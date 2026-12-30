/**
 * Free-tier-safe Gemini request scheduler & retry queue.
 * - Serializes API calls through a paced FIFO queue so concurrent multi-agent turns
 *   never burst past RPM ceilings.
 * - Tracks sliding 60s request timestamps and enforces minimum spacing.
 * - Automatically retries 429 / 503 / transient errors with exponential backoff + jitter.
 */
export class GeminiRateLimiter {
  constructor(maxRpm = 10, onTelemetry = null) {
    this.maxRpm = Math.min(Math.max(Number(maxRpm) || 10, 1), 60);
    this.onTelemetry = onTelemetry;
    this.queue = [];
    this.running = false;
    this.requestTimestamps = [];
    this.lastCompletedOrStartedAt = 0;
    this.totalRequests = 0;
    this.totalRetries = 0;
    this.lastThrottleMs = 0;
    this.activeTask = null;
  }

  setMaxRpm(maxRpm) {
    const parsed = Number(maxRpm);
    if (Number.isFinite(parsed)) {
      this.maxRpm = Math.min(Math.max(Math.round(parsed), 1), 60);
      this.emitTelemetry();
    }
  }

  setTelemetryListener(fn) {
    this.onTelemetry = fn;
  }

  pruneWindow(now = Date.now()) {
    const cutoff = now - 60_000;
    while (this.requestTimestamps.length > 0 && this.requestTimestamps[0] <= cutoff) {
      this.requestTimestamps.shift();
    }
  }

  getTelemetry() {
    this.pruneWindow();
    return {
      maxRpm: this.maxRpm,
      rpmUsed: this.requestTimestamps.length,
      queueLength: this.queue.length,
      running: this.running,
      activeTask: this.activeTask,
      totalRequests: this.totalRequests,
      totalRetries: this.totalRetries,
      lastThrottleMs: this.lastThrottleMs,
    };
  }

  emitTelemetry(extra = null) {
    if (typeof this.onTelemetry === 'function') {
      this.onTelemetry({ ...this.getTelemetry(), ...(extra || {}) });
    }
  }

  schedule(meta, fn) {
    return new Promise((resolve, reject) => {
      this.queue.push({ meta: meta || {}, fn, resolve, reject });
      this.emitTelemetry();
      void this.drain();
    });
  }

  async waitForSlot(meta) {
    const minSpacingMs = Math.ceil(60_000 / this.maxRpm);

    while (true) {
      const now = Date.now();
      this.pruneWindow(now);

      let waitMs = 0;
      if (this.requestTimestamps.length >= this.maxRpm) {
        const oldest = this.requestTimestamps[0];
        waitMs = Math.max(waitMs, oldest + 60_000 - now + 150);
      }

      const elapsedSinceLast = now - this.lastCompletedOrStartedAt;
      if (this.lastCompletedOrStartedAt > 0 && elapsedSinceLast < minSpacingMs) {
        waitMs = Math.max(waitMs, minSpacingMs - elapsedSinceLast);
      }

      if (waitMs <= 0) {
        this.lastThrottleMs = 0;
        this.requestTimestamps.push(Date.now());
        this.lastCompletedOrStartedAt = Date.now();
        this.totalRequests += 1;
        this.emitTelemetry();
        return;
      }

      this.lastThrottleMs = waitMs;
      this.emitTelemetry({
        throttled: true,
        waitMs,
        agentName: meta?.agentName || 'System',
        purpose: meta?.purpose || 'Gemini call',
      });
      await sleep(waitMs);
    }
  }

  async executeWithRetry(meta, fn) {
    const maxRetries = 4;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      await this.waitForSlot(meta);

      try {
        return await fn();
      } catch (err) {
        const retryInfo = classifyError(err);
        if (!retryInfo.retryable || attempt === maxRetries) {
          throw err;
        }

        this.totalRetries += 1;
        const backoffMs =
          retryInfo.retryAfterMs ||
          Math.min(4000 * 2 ** attempt + Math.floor(Math.random() * 900), 45_000);

        this.lastThrottleMs = backoffMs;
        this.emitTelemetry({
          retrying: true,
          attempt: attempt + 1,
          waitMs: backoffMs,
          reason: retryInfo.reason,
          agentName: meta?.agentName || 'System',
        });

        await sleep(backoffMs);
      }
    }
  }

  async drain() {
    if (this.running) return;
    this.running = true;

    try {
      while (this.queue.length > 0) {
        const item = this.queue.shift();
        this.activeTask = {
          agentName: item.meta?.agentName || 'Agent',
          purpose: item.meta?.purpose || 'Processing',
          startedAt: Date.now(),
        };
        this.emitTelemetry();

        try {
          const result = await this.executeWithRetry(item.meta, item.fn);
          item.resolve(result);
        } catch (err) {
          item.reject(err);
        } finally {
          this.activeTask = null;
          this.emitTelemetry();
        }
      }
    } finally {
      this.running = false;
      this.activeTask = null;
      this.emitTelemetry();
    }
  }
}

function classifyError(err) {
  const status = Number(err?.status ?? err?.statusCode ?? err?.code ?? 0);
  const message = String(err?.message || err || '');

  // Never retry bad API keys, permission failures, or invalid requests
  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return { retryable: false, reason: message };
  }

  const isRateLimit =
    status === 429 ||
    /429|RESOURCE_EXHAUSTED|Too Many Requests|quota|rate limit/i.test(message);

  const isTransient =
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /UNAVAILABLE|ECONNRESET|ETIMEDOUT|fetch failed|overloaded/i.test(message);

  if (!isRateLimit && !isTransient) {
    return { retryable: false, reason: message };
  }

  // Parse explicit retry delay if Google API included one (e.g. "retry in 14.2s")
  let retryAfterMs = 0;
  const secMatch = message.match(/retry(?:\s+in|\s+after)?\s+(\d+(?:\.\d+)?)\s*s/i);
  if (secMatch) {
    retryAfterMs = Math.ceil(Number.parseFloat(secMatch[1]) * 1000) + 500;
  }

  return {
    retryable: true,
    retryAfterMs,
    reason: isRateLimit ? 'Rate limit (429)' : 'Transient server error',
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
