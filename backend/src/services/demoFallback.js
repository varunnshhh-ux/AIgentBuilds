/**
 * Realistic offline simulation fallback used ONLY when GEMINI_API_KEY is not configured yet.
 * Every response explicitly marks mode: 'demo' so the operator can distinguish live Gemini
 * executions from offline evaluation runs.
 */

export function demoCeoStrategy({ area, niche }) {
  const categories = String(niche || 'Cafes, Gyms, Real Estate')
    .split(/,|&|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  return {
    goalSummary: `Capture high-rated local businesses in ${area} (${niche}) relying only on Google Maps/Instagram/Justdial and convert 30%+ via free custom 24-hour website previews.`,
    targetLeadsGoal: 24,
    previewConversionTargetPct: 35,
    recommendedOffer: 'Free custom preview link first — INR 4,999 complete launch package (no advance)',
    hinglishToneGuideline: `Warm, respectful local ${area} Hinglish ("Namaste ji", "Sir/Bhaiya", zero pushy jargon, 2-3 short WhatsApp lines max).`,
    pitchAngles: [
      'Highlight their strong Google Maps rating and explain how customers searching Google still prefer a direct official website.',
      'Offer a zero-cost bespoke website preview built around their exact offerings before asking for a single rupee.',
      'Include a 1-tap WhatsApp inquiry/booking button so local leads convert directly on WhatsApp without aggregator commissions.',
    ],
    kpis: [
      { label: 'Qualified No-Site Leads', target: '24 businesses' },
      { label: 'Hinglish Reply Rate', target: '42%+' },
      { label: 'Free Previews Delivered', target: '10 live demos' },
      { label: 'Starter Deals Closed', target: '3-4 @ INR 4,999' },
    ],
    categoriesToScout: categories.length ? categories : ['Cafes', 'Gyms', 'Real Estate'],
  };
}

export function demoCloserPitch({ lead, previewUrl = '' }) {
  const ratingText =
    lead.rating >= 4.2 ? `Google pe aapki ${lead.rating}★ rating aur reviews dekh kar accha laga!` : 'Google Maps pe aapka business dekha!';
  const gapText =
    lead.websiteStatus === 'INSTAGRAM_ONLY'
      ? 'Abhi sirf Instagram page show ho raha hai, official website nahi dikh rahi.'
      : lead.websiteStatus === 'JUSTDIAL_ONLY'
        ? 'Abhi sirf directory listing dikh rahi hai, khud ki website nahi hai.'
        : 'Abhi Google pe aapki apni official website link nahi dikh rahi.';

  if (previewUrl) {
    return `Namaste ji! ${lead.name} (${lead.city}) ke baare mein ${ratingText} ${gapText} Maine aapke business ke liye pehle se ek FREE custom sample website preview banaya hai — yahan dekhein: ${previewUrl} . Agar design pasand aaye toh aapke menu/services ke hisaab se customize karke launch kar denge, koi advance nahi hai ji!`;
  }

  return `Namaste ji! ${lead.name} (${lead.city}) ke baare mein ${ratingText} ${gapText} Main aapke liye ek FREE custom website preview bana sakta hu taaki customers direct WhatsApp pe book/order kar sakein — agar pasand aaye toh hi aage baat karenge. Kya main ek quick demo preview share karu?`;
}

export function demoCloserReply({ lead, messages, ownerMessage }) {
  const lower = String(ownerMessage || '').toLowerCase();
  const prevReq = lead.requirements || {};
  const updatedReq = {
    theme: prevReq.theme || '',
    pages: prevReq.pages || '',
    offerings: prevReq.offerings || '',
    contactWhatsapp: prevReq.contactWhatsapp || lead.phone || '',
    photoNotes: prevReq.photoNotes || '',
    clientAgreed: Boolean(prevReq.clientAgreed),
  };

  // Detect theme mentions
  if (/dark|black|gold|minimal|warm|green|blue|white|luxury|modern|classic|earthy|theme|color/i.test(lower)) {
    updatedReq.theme = ownerMessage.slice(0, 120);
  }
  // Detect pages / sections
  if (/page|home|about|menu|gallery|contact|pricing|plan|listing|service|review|section/i.test(lower)) {
    updatedReq.pages = updatedReq.pages
      ? `${updatedReq.pages}; ${ownerMessage.slice(0, 120)}`
      : ownerMessage.slice(0, 120);
  }
  // Detect offerings / menu / pricing items
  if (/coffee|pizza|chai|membership|pt|flat|villa|bhk|dental|physio|hair|facial|price|rs|₹|inr|\d{3,5}/i.test(lower)) {
    updatedReq.offerings = updatedReq.offerings
      ? `${updatedReq.offerings}; ${ownerMessage.slice(0, 180)}`
      : ownerMessage.slice(0, 180);
  }
  // Detect photos / WhatsApp CTA
  if (/photo|image|pic|whatsapp|cta|number|timing|hours|am|pm/i.test(lower)) {
    updatedReq.photoNotes = ownerMessage.slice(0, 140);
  }
  if (/haan|yes|ok|thik|theek|bana do|kar do|bhejo|demo|preview|sure|chalega/i.test(lower)) {
    updatedReq.clientAgreed = true;
  }

  let replyMessage = '';
  if (/kitna|price|cost|charge|paise|budget|fee|rupee/i.test(lower)) {
    replyMessage =
      'Bilkul valid sawaal hai ji! Abhi preview bilkul FREE hai — koi charge nahi. Agar aapko design pasand aaya toh humara complete mobile-friendly website + WhatsApp booking setup sirf ₹4,999 one-time mein launch ho jaata hai. Pehle free preview ke liye bas aapka theme vibe aur main menu/services bata dijiye?';
  } else if (/insta|instagram|justdial|maps|already|zaroorat|need/i.test(lower)) {
    replyMessage =
      'Haan ji, Instagram aur Maps zaroori hain, bas dikkat ye hoti hai ki Jab naye log Google pe search karte hain toh ek clean website instant trust banati hai aur direct WhatsApp pe lead aati hai — bina kisi commission ke. Ek free preview dekh lijiye, 2 minute mein samajh aa jayega. Aapke main 3-4 services aur preferred colour theme kya rakhein?';
  } else if (updatedReq.clientAgreed && (!updatedReq.theme || !updatedReq.offerings)) {
    const missing = [];
    if (!updatedReq.theme) missing.push('colour theme (jaise dark-gold, warm minimal, ya fresh bright)');
    if (!updatedReq.offerings) missing.push('top 4-5 items/services aur approx prices');
    if (!updatedReq.pages) missing.push('kaunse sections chahiye (Menu, Gallery, Location/WhatsApp)');
    replyMessage = `Shukriya ji! Main abhi aapka free preview ready karwata hu. Bas ek chhoti si detail confirm kar dijiye: ${missing.join(', ')}? Aur WhatsApp order/booking button is hi number (${lead.phone || 'current number'}) pe rakh du?`;
  } else if (updatedReq.theme && updatedReq.offerings) {
    updatedReq.clientAgreed = true;
    replyMessage = `Perfect ji, saari details note kar li hain (${lead.name} ke liye ${updatedReq.theme} look + WhatsApp CTA). Humari Web Builder team abhi aapka live preview generate kar rahi hai — bas kuch seconds mein ready link share karta hu!`;
  } else {
    replyMessage = `Bahut badhiya ji! ${lead.name} ke liye ek clean aur fast website kaafi strong impact banayegi. Preview customize karne ke liye bas 3 cheezein bata dijiye: (1) Pasand ka colour theme, (2) Aapke top services/menu prices ke saath, aur (3) Direct WhatsApp inquiry number & shop timings?`;
  }

  const filledCount = [
    updatedReq.theme,
    updatedReq.pages,
    updatedReq.offerings,
    updatedReq.contactWhatsapp,
    updatedReq.photoNotes || updatedReq.clientAgreed,
  ].filter(Boolean).length;

  const requirementsScore = Math.min(100, Math.max(20, filledCount * 20));

  return {
    replyMessage,
    extractedRequirements: updatedReq,
    requirementsScore,
    suggestedStage: requirementsScore >= 60 ? 'requirements_ready' : 'in_conversation',
  };
}

export function demoManagerMessageQa({ draftMessage, lead, preservedUrl = '' }) {
  const text = String(draftMessage || '').trim();
  const hasRobotic = /kindly revert|do the needful|esteemed|synergy|dear sir\/madam|click here now|limited time offer/i.test(
    text,
  );
  const score = hasRobotic ? 72 : 95;
  let revised = hasRobotic
    ? `Namaste ji! ${lead.name} ke liye ek free custom website preview ready kar sakte hain with direct WhatsApp inquiry button. Agar pasand aaye toh hi aage baat karenge — kya main demo link bheju?`
    : text;

  if (preservedUrl && !revised.includes(preservedUrl)) {
    revised = `${revised} (${preservedUrl})`;
  }

  return {
    approved: !hasRobotic,
    qaScore: score,
    issuesFound: hasRobotic ? ['Overly formal / robotic phrasing detected'] : [],
    revisedMessage: revised,
    qaNotes: hasRobotic
      ? 'Manager rewrote message into polite, conversational Indian Hinglish.'
      : 'Sounds natural, warm Hinglish, polite, and non-spammy. Ready to send.',
  };
}

function getCategoryTemplateSpec(lead) {
  const cat = String(lead.category || '').toLowerCase();
  if (cat.includes('gym') || cat.includes('fitness')) {
    return {
      paletteName: 'Obsidian Energy',
      primaryHex: '#0F172A',
      accentHex: '#10B981',
      styleMode: 'dark',
      tagline: `Transform your strength at ${lead.city}'s premier training space`,
      pagesOrSections: ['Home', 'Programs', 'Memberships', 'Trainers', 'Visit & WhatsApp'],
      offerings: [
        { name: 'Monthly Strength Access', description: 'Full free-weights, squat racks & turf zone access', price: '₹1,999/mo', badge: 'Popular' },
        { name: 'Quarterly Transformation', description: 'Gym access + custom nutrition & weekly body scan', price: '₹4,999/3 mo', badge: 'Best Value' },
        { name: '1-on-1 Personal Coaching', description: 'Dedicated certified coach & progressive overload plan', price: '₹6,500/mo', badge: 'Pro' },
        { name: 'Morning HIIT & Mobility', description: 'Small-group metabolic conditioning batch', price: '₹2,499/mo', badge: 'New' },
      ],
      ctaText: 'Book Free Trial on WhatsApp',
    };
  }
  if (cat.includes('real estate') || cat.includes('property') || cat.includes('realty')) {
    return {
      paletteName: 'Heritage Gold & Ivory',
      primaryHex: '#1E293B',
      accentHex: '#D97706',
      styleMode: 'light',
      tagline: `Verified residential & commercial properties across ${lead.city}`,
      pagesOrSections: ['Home', 'Featured Properties', 'Why Trust Us', 'Neighborhoods', 'Book Site Visit'],
      offerings: [
        { name: '3 BHK Luxury Residences', description: 'RERA-approved gated apartments with clubhouse & parking', price: '₹78L onwards', badge: 'Featured' },
        { name: 'Independent Corner Villas', description: 'Duplex modern villas with landscaped terrace garden', price: '₹1.45 Cr', badge: 'Premium' },
        { name: 'Commercial Retail Showrooms', description: 'High-footfall main road frontage spaces for lease/sale', price: '₹45,000/mo', badge: 'High ROI' },
        { name: 'Residential JDA/DTCP Plots', description: 'Clear-title investment plots near rapid growth corridors', price: '₹32,000/sq yd', badge: 'Verified' },
      ],
      ctaText: 'Schedule Site Visit on WhatsApp',
    };
  }
  if (cat.includes('clinic') || cat.includes('dental') || cat.includes('physio') || cat.includes('skin')) {
    return {
      paletteName: 'Clinical Teal & Pearl',
      primaryHex: '#0F766E',
      accentHex: '#06B6D4',
      styleMode: 'light',
      tagline: `Compassionate, evidence-based specialist care in ${lead.city}`,
      pagesOrSections: ['Home', 'Treatments', 'Doctor Profile', 'Patient Reviews', 'Book Appointment'],
      offerings: [
        { name: 'Specialist Consultation', description: 'Detailed diagnostic assessment & digital treatment roadmap', price: '₹500', badge: 'Walk-in / Slot' },
        { name: 'Preventive Care Package', description: 'Comprehensive checkup, scaling & follow-up guidance', price: '₹1,499', badge: 'Recommended' },
        { name: 'Advanced Rehab & Therapy', description: 'Modern equipment-assisted recovery sessions', price: '₹900/session', badge: 'Popular' },
        { name: 'Family Care Annual Plan', description: 'Priority slots & routine checkups for 4 family members', price: '₹3,999/yr', badge: 'Family' },
      ],
      ctaText: 'Book Appointment on WhatsApp',
    };
  }
  // Default Cafe / Salon / Local Business
  return {
    paletteName: 'Warm Espresso & Terracotta',
    primaryHex: '#1C1917',
    accentHex: '#EA580C',
    styleMode: 'dark',
    tagline: `Handcrafted flavors & warm neighborhood hospitality in ${lead.city}`,
    pagesOrSections: ['Home', 'Signature Menu', 'Our Story', 'Gallery', 'Order / Reserve'],
    offerings: [
      { name: 'Signature House Brew', description: 'Single-origin slow-poured roast with house spices', price: '₹220', badge: 'Bestseller' },
      { name: 'Artisan Wood-Fired Flatbread', description: '24-hour fermented dough topped with farm-fresh herbs', price: '₹390', badge: 'Chef Special' },
      { name: 'Classic Bun Maska & Kulhad Chai', description: 'Evening comfort pairing served fresh all day', price: '₹160', badge: 'Local Favorite' },
      { name: 'Weekend Tasting Platter', description: 'Curated combo for two with dessert & cold brews', price: '₹749', badge: 'Combo' },
    ],
    ctaText: 'Order / Reserve Table on WhatsApp',
  };
}

export function demoExtractSpec({ lead, messages = [] }) {
  const base = getCategoryTemplateSpec(lead);
  const transcriptText = messages.map((m) => m.body).join(' ');
  const isDarkRequested = /dark|black|gold|night|obsidian/i.test(transcriptText);
  const isLightRequested = /light|white|clean|minimal|pastel|ivory/i.test(transcriptText);

  const req = lead.requirements || {};
  const whatsappClean = (req.contactWhatsapp || lead.phone || '+919800000000').replace(/\D/g, '');

  return {
    businessName: lead.name,
    tagline: base.tagline,
    category: lead.category,
    city: lead.city,
    address: lead.address,
    phone: lead.phone || '+91 98290 11223',
    whatsappNumber: whatsappClean.startsWith('91') ? whatsappClean : `91${whatsappClean.slice(-10)}`,
    hours: 'Mon - Sun: 9:00 AM - 10:30 PM',
    theme: {
      paletteName: req.theme ? `${req.theme} (${base.paletteName})` : base.paletteName,
      primaryHex: base.primaryHex,
      accentHex: base.accentHex,
      styleMode: isLightRequested ? 'light' : isDarkRequested ? 'dark' : base.styleMode,
      fontPairing: 'Plus Jakarta Sans + Playfair Display',
    },
    pagesOrSections: base.pagesOrSections,
    offerings: base.offerings,
    ctaText: base.ctaText,
    photoSubjects: req.photoNotes ? [req.photoNotes] : [`${lead.category} interior in ${lead.city}`, 'Signature customer experience'],
    highlights: [
      `${lead.rating || 4.6}★ Google Rating (${lead.reviewCount || 150}+ verified local reviews)`,
      `Conveniently located at ${lead.address}`,
      'Instant WhatsApp response & direct zero-commission booking',
    ],
    clientNotesFromChat: req.offerings || 'Curated from Closer conversation & business profile',
  };
}

export function buildWebsiteBundleFromSpec(spec) {
  const isDark = spec.theme?.styleMode === 'dark';
  const accent = spec.theme?.accentHex || '#F59E0B';
  const bgPage = isDark ? '#0B0F17' : '#FAF9F6';
  const bgCard = isDark ? '#131A26' : '#FFFFFF';
  const textMain = isDark ? '#F8FAFC' : '#0F172A';
  const textMuted = isDark ? '#94A3B8' : '#475569';
  const borderCol = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)';
  const waDigits = String(spec.whatsappNumber || spec.phone || '919829011223').replace(/\D/g, '');
  const waLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(`Namaste ${spec.businessName}! I saw your website and would like to inquire.`)}`;

  const stylesCss = `:root {
  --bg-page: ${bgPage};
  --bg-card: ${bgCard};
  --text-main: ${textMain};
  --text-muted: ${textMuted};
  --accent: ${accent};
  --border-subtle: ${borderCol};
}

html {
  scroll-behavior: smooth;
}

body {
  background-color: var(--bg-page);
  color: var(--text-main);
  font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
}

.font-display {
  font-family: 'Playfair Display', Georgia, serif;
}

.glass-nav {
  backdrop-filter: blur(14px);
  background: ${isDark ? 'rgba(11, 15, 23, 0.82)' : 'rgba(250, 249, 246, 0.86)'};
  border-bottom: 1px solid var(--border-subtle);
}

.accent-btn {
  background-color: var(--accent);
  color: #ffffff;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.accent-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 28px -8px ${accent}66;
}
`;

  const appJs = `document.addEventListener('DOMContentLoaded', () => {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
    });
  }

  const form = document.getElementById('whatsapp-inquiry-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('inq-name')?.value?.trim() || 'Guest';
      const item = document.getElementById('inq-item')?.value?.trim() || 'General Inquiry';
      const notes = document.getElementById('inq-notes')?.value?.trim() || '';
      const msg = \`Namaste ${spec.businessName}! My name is \${name}. Inquiry for: \${item}. \${notes}\`.trim();
      const url = \`https://wa.me/${waDigits}?text=\${encodeURIComponent(msg)}\`;
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }
});
`;

  const offeringsHtml = (spec.offerings || [])
    .map(
      (item) => `
        <div class="rounded-2xl p-6 border transition-all duration-200 hover:-translate-y-1" style="background: var(--bg-card); border-color: var(--border-subtle);">
          <div class="flex items-start justify-between gap-3 mb-3">
            <h3 class="text-lg font-bold">${escapeHtml(item.name)}</h3>
            ${item.badge ? `<span class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0" style="background: ${accent}22; color: ${accent};">${escapeHtml(item.badge)}</span>` : ''}
          </div>
          <p class="text-sm leading-relaxed mb-4" style="color: var(--text-muted);">${escapeHtml(item.description)}</p>
          <div class="flex items-center justify-between pt-3 border-t" style="border-color: var(--border-subtle);">
            <span class="text-base font-extrabold" style="color: ${accent};">${escapeHtml(item.price)}</span>
            <a href="#contact" class="text-xs font-semibold underline underline-offset-4 opacity-80 hover:opacity-100">Inquire &rarr;</a>
          </div>
        </div>`,
    )
    .join('\n');

  const highlightsHtml = (spec.highlights || [])
    .map(
      (h) => `
        <div class="flex items-start gap-3 p-4 rounded-xl border" style="background: var(--bg-card); border-color: var(--border-subtle);">
          <span class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style="background: ${accent}22; color: ${accent};">&#10003;</span>
          <p class="text-sm font-medium">${escapeHtml(h)}</p>
        </div>`,
    )
    .join('\n');

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(spec.businessName)} | ${escapeHtml(spec.category)} in ${escapeHtml(spec.city)}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="./styles.css" />
</head>
<body class="antialiased">
  <header class="sticky top-0 z-40 glass-nav">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
      <a href="#top" class="flex items-center gap-2.5">
        <span class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-sm" style="background: var(--accent);">
          ${escapeHtml((spec.businessName || 'B').slice(0, 1).toUpperCase())}
        </span>
        <div>
          <span class="font-display font-bold text-lg tracking-tight block leading-none">${escapeHtml(spec.businessName)}</span>
          <span class="text-[11px] opacity-70">${escapeHtml(spec.city)}</span>
        </div>
      </a>
      <nav class="hidden md:flex items-center gap-7 text-sm font-medium">
        <a href="#offerings" class="hover:opacity-75">Offerings</a>
        <a href="#highlights" class="hover:opacity-75">Why Us</a>
        <a href="#contact" class="hover:opacity-75">Location</a>
        <a href="${waLink}" target="_blank" rel="noopener noreferrer" class="accent-btn px-4 py-2 rounded-xl font-semibold text-sm">
          WhatsApp Us
        </a>
      </nav>
      <button id="mobile-menu-btn" aria-label="Toggle Menu" class="md:hidden p-2 rounded-lg border" style="border-color: var(--border-subtle);">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
    </div>
    <div id="mobile-menu" class="hidden md:hidden px-4 pb-4 space-y-2 border-t" style="border-color: var(--border-subtle);">
      <a href="#offerings" class="block py-2 text-sm font-medium">Offerings</a>
      <a href="#highlights" class="block py-2 text-sm font-medium">Why Us</a>
      <a href="#contact" class="block py-2 text-sm font-medium">Location &amp; Contact</a>
      <a href="${waLink}" target="_blank" rel="noopener noreferrer" class="block text-center accent-btn px-4 py-2.5 rounded-xl font-semibold text-sm">
        ${escapeHtml(spec.ctaText || 'Chat on WhatsApp')}
      </a>
    </div>
  </header>

  <main id="top">
    <section class="relative overflow-hidden py-16 sm:py-24">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-center">
        <div class="lg:col-span-7 space-y-6">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border" style="border-color: var(--border-subtle); background: var(--bg-card);">
            <span class="w-2 h-2 rounded-full" style="background: var(--accent);"></span>
            ${escapeHtml(spec.category)} &bull; ${escapeHtml(spec.city)}
          </div>
          <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
            ${escapeHtml(spec.businessName)}
          </h1>
          <p class="text-base sm:text-lg leading-relaxed max-w-xl" style="color: var(--text-muted);">
            ${escapeHtml(spec.tagline)}
          </p>
          <div class="flex flex-wrap items-center gap-4 pt-2">
            <a href="${waLink}" target="_blank" rel="noopener noreferrer" class="accent-btn px-6 py-3.5 rounded-2xl font-bold text-sm sm:text-base inline-flex items-center gap-2">
              ${escapeHtml(spec.ctaText || 'Chat on WhatsApp')}
            </a>
            <a href="#offerings" class="px-6 py-3.5 rounded-2xl font-semibold text-sm sm:text-base border transition hover:opacity-80" style="border-color: var(--border-subtle); background: var(--bg-card);">
              Explore Menu &amp; Pricing
            </a>
          </div>
        </div>
        <div class="lg:col-span-5">
          <div class="rounded-3xl p-6 sm:p-8 border shadow-2xl space-y-5" style="background: var(--bg-card); border-color: var(--border-subtle);">
            <div class="aspect-[4/3] rounded-2xl flex flex-col items-center justify-center p-6 text-center relative overflow-hidden" style="background: linear-gradient(135deg, ${accent}25, ${accent}08); border: 1px dashed ${accent}55;">
              <div class="text-xs uppercase tracking-widest font-bold mb-2" style="color: ${accent};">Official Local Presence</div>
              <div class="font-display text-2xl font-bold mb-1">${escapeHtml(spec.businessName)}</div>
              <p class="text-xs max-w-xs" style="color: var(--text-muted);">${escapeHtml(spec.address)}</p>
            </div>
            <div class="grid grid-cols-2 gap-3 text-sm">
              <div class="p-3.5 rounded-xl border" style="border-color: var(--border-subtle);">
                <div class="text-xs" style="color: var(--text-muted);">Timings</div>
                <div class="font-semibold mt-0.5 text-xs sm:text-sm">${escapeHtml(spec.hours || 'Open Daily')}</div>
              </div>
              <div class="p-3.5 rounded-xl border" style="border-color: var(--border-subtle);">
                <div class="text-xs" style="color: var(--text-muted);">Direct Phone</div>
                <div class="font-semibold mt-0.5 text-xs sm:text-sm">${escapeHtml(spec.phone || '')}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="offerings" class="py-16 border-t" style="border-color: var(--border-subtle);">
      <div class="max-w-6xl mx-auto px-4 sm:px-6">
        <div class="max-w-2xl mb-10">
          <span class="text-xs font-bold uppercase tracking-widest" style="color: ${accent};">Curated Offerings</span>
          <h2 class="font-display text-3xl sm:text-4xl font-bold mt-2">Popular Services &amp; Pricing</h2>
        </div>
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          ${offeringsHtml}
        </div>
      </div>
    </section>

    <section id="highlights" class="py-16 border-t" style="border-color: var(--border-subtle);">
      <div class="max-w-6xl mx-auto px-4 sm:px-6">
        <div class="grid lg:grid-cols-12 gap-8 items-center">
          <div class="lg:col-span-5 space-y-3">
            <span class="text-xs font-bold uppercase tracking-widest" style="color: ${accent};">Trusted Locally</span>
            <h2 class="font-display text-3xl font-bold">Why Customers Choose ${escapeHtml(spec.businessName)}</h2>
            <p class="text-sm leading-relaxed" style="color: var(--text-muted);">
              Direct official booking without third-party delays or hidden commissions. Reach our team on WhatsApp in one tap.
            </p>
          </div>
          <div class="lg:col-span-7 grid sm:grid-cols-1 gap-3">
            ${highlightsHtml}
          </div>
        </div>
      </div>
    </section>

    <section id="contact" class="py-16 border-t" style="border-color: var(--border-subtle);">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-8 items-start">
        <div class="space-y-4">
          <span class="text-xs font-bold uppercase tracking-widest" style="color: ${accent};">Visit or Message</span>
          <h2 class="font-display text-3xl font-bold">Connect Directly on WhatsApp</h2>
          <p class="text-sm" style="color: var(--text-muted);">${escapeHtml(spec.address)}</p>
          <div class="space-y-2 text-sm pt-2">
            <div><strong>Phone:</strong> ${escapeHtml(spec.phone || '')}</div>
            <div><strong>Hours:</strong> ${escapeHtml(spec.hours || 'Open Daily')}</div>
          </div>
        </div>
        <form id="whatsapp-inquiry-form" class="rounded-2xl p-6 border space-y-4" style="background: var(--bg-card); border-color: var(--border-subtle);">
          <h3 class="font-bold text-lg">Send Quick Inquiry</h3>
          <input id="inq-name" type="text" required placeholder="Your Name" class="w-full px-4 py-3 rounded-xl text-sm border bg-transparent outline-none" style="border-color: var(--border-subtle);" />
          <input id="inq-item" type="text" placeholder="Service / Item you're looking for" class="w-full px-4 py-3 rounded-xl text-sm border bg-transparent outline-none" style="border-color: var(--border-subtle);" />
          <textarea id="inq-notes" rows="2" placeholder="Preferred date, time, or question..." class="w-full px-4 py-3 rounded-xl text-sm border bg-transparent outline-none" style="border-color: var(--border-subtle);"></textarea>
          <button type="submit" class="w-full accent-btn py-3.5 rounded-xl font-bold text-sm">
            ${escapeHtml(spec.ctaText || 'Send via WhatsApp')}
          </button>
        </form>
      </div>
    </section>
  </main>

  <footer class="py-8 border-t text-center text-xs" style="border-color: var(--border-subtle); color: var(--text-muted);">
    &copy; ${new Date().getFullYear()} ${escapeHtml(spec.businessName)} &bull; ${escapeHtml(spec.city)}. All rights reserved.
  </footer>

  <script src="./app.js"></script>
</body>
</html>`;

  const previewHtml = buildSelfContainedPreviewHtml(indexHtml, stylesCss, appJs);

  return {
    files: {
      'index.html': indexHtml,
      'styles.css': stylesCss,
      'app.js': appJs,
      'spec.json': JSON.stringify(spec, null, 2),
    },
    previewHtml,
  };
}

export function buildSelfContainedPreviewHtml(indexHtml, stylesCss, appJs) {
  let html = String(indexHtml || '');
  const styleTag = `<style>\n${stylesCss || ''}\n</style>`;
  const scriptTag = `<script>\n${appJs || ''}\n</script>`;

  if (/<link[^>]*href=["']\.\/styles\.css["'][^>]*>/i.test(html)) {
    html = html.replace(/<link[^>]*href=["']\.\/styles\.css["'][^>]*>/i, styleTag);
  } else if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `${styleTag}\n</head>`);
  }

  if (/<script[^>]*src=["']\.\/app\.js["'][^>]*><\/script>/i.test(html)) {
    html = html.replace(/<script[^>]*src=["']\.\/app\.js["'][^>]*><\/script>/i, scriptTag);
  } else if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${scriptTag}\n</body>`);
  }

  return html;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
