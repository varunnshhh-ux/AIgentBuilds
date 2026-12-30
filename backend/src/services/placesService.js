import { getConfig } from '../config/env.js';

const NON_OFFICIAL_DOMAINS = [
  'instagram.com',
  'facebook.com',
  'fb.com',
  'fb.me',
  'justdial.com',
  'sulekha.com',
  'maps.google.',
  'google.com/maps',
  'goo.gl/maps',
  'maps.app.goo.gl',
  'g.page',
  'openstreetmap.org',
  'zomato.com',
  'swiggy.com',
  'practo.com',
  'indiamart.com',
  'linktr.ee',
  'whatsapp.com',
  'wa.me',
  'youtube.com',
  'youtu.be',
  'magicpin.in',
  '99acres.com',
  'magicbricks.com',
  'nobroker.in',
  'jdmagicbox.com',
  'tradeindia.com',
];

export function classifyBusinessUrl(websiteUri = '', googleMapsUri = '') {
  const url = String(websiteUri || '').trim();
  if (!url) {
    return {
      hasOfficialWebsite: false,
      websiteStatus: 'NO_WEBSITE',
      sourceUrl: googleMapsUri || '',
      reason: 'No website URL listed on public listing',
    };
  }

  const lower = url.toLowerCase();
  if (lower.includes('instagram.com') || lower.includes('facebook.com') || lower.includes('fb.')) {
    return {
      hasOfficialWebsite: false,
      websiteStatus: 'INSTAGRAM_ONLY',
      sourceUrl: url,
      reason: 'Only social media link (Instagram/Facebook), no official website',
    };
  }
  if (
    lower.includes('justdial.com') ||
    lower.includes('sulekha.com') ||
    lower.includes('zomato.com') ||
    lower.includes('swiggy.com') ||
    lower.includes('practo.com') ||
    lower.includes('indiamart.com') ||
    lower.includes('99acres.com') ||
    lower.includes('magicbricks.com') ||
    lower.includes('magicpin.in')
  ) {
    return {
      hasOfficialWebsite: false,
      websiteStatus: 'JUSTDIAL_ONLY',
      sourceUrl: url,
      reason: 'Only directory/aggregator listing, no official business website',
    };
  }
  if (
    lower.includes('maps.google') ||
    lower.includes('google.com/maps') ||
    lower.includes('goo.gl/maps') ||
    lower.includes('maps.app.goo.gl') ||
    lower.includes('g.page') ||
    lower.includes('openstreetmap.org')
  ) {
    return {
      hasOfficialWebsite: false,
      websiteStatus: 'MAPS_ONLY',
      sourceUrl: url,
      reason: 'Only Maps profile link, no official website',
    };
  }

  const isNonOfficial = NON_OFFICIAL_DOMAINS.some((domain) => lower.includes(domain));
  if (isNonOfficial) {
    return {
      hasOfficialWebsite: false,
      websiteStatus: 'MAPS_ONLY',
      sourceUrl: url,
      reason: 'Third-party link only, no standalone business domain',
    };
  }

  return {
    hasOfficialWebsite: true,
    websiteStatus: 'HAS_OFFICIAL_WEBSITE',
    sourceUrl: url,
    reason: 'Already owns an official website',
  };
}

/**
 * Live Google Places API (New v1 with Legacy Text Search fallback).
 */
async function searchGooglePlacesLive({ city, category, apiKey }) {
  const query = `${category} in ${city}`;

  try {
    const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.rating,places.userRatingCount,places.websiteUri,places.googleMapsUri,places.primaryTypeDisplayName',
      },
      body: JSON.stringify({
        textQuery: query,
        maxResultCount: 18,
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (resp.ok) {
      const data = await resp.json();
      const places = Array.isArray(data.places) ? data.places : [];
      if (places.length > 0) {
        return places.map((p) => ({
          googlePlaceId: p.id || '',
          name: p.displayName?.text || 'Local Business',
          category: p.primaryTypeDisplayName?.text || category,
          city,
          address: p.formattedAddress || city,
          phone: p.internationalPhoneNumber || p.nationalPhoneNumber || '',
          rating: Number(p.rating || 0),
          reviewCount: Number(p.userRatingCount || 0),
          rawWebsite: p.websiteUri || '',
          googleMapsUri: p.googleMapsUri || '',
        }));
      }
    }
  } catch {
    // Fall back to legacy Places API
  }

  const searchUrl = new URL('https://maps.googleapis.com/maps/api/place/textsearch/json');
  searchUrl.searchParams.set('query', query);
  searchUrl.searchParams.set('key', apiKey);

  const searchRes = await fetch(searchUrl, { signal: AbortSignal.timeout(12_000) });
  const searchJson = await searchRes.json();

  if (searchJson.status && !['OK', 'ZERO_RESULTS'].includes(searchJson.status)) {
    throw new Error(
      `Google Places API error (${searchJson.status}): ${searchJson.error_message || 'Check API key & billing'}`,
    );
  }

  const results = (searchJson.results || []).slice(0, 12);
  const hydrated = [];

  for (const item of results) {
    const detailsUrl = new URL('https://maps.googleapis.com/maps/api/place/details/json');
    detailsUrl.searchParams.set('place_id', item.place_id);
    detailsUrl.searchParams.set(
      'fields',
      'name,formatted_address,formatted_phone_number,international_phone_number,website,url,rating,user_ratings_total',
    );
    detailsUrl.searchParams.set('key', apiKey);

    const detRes = await fetch(detailsUrl, { signal: AbortSignal.timeout(10_000) });
    const detJson = await detRes.json();
    const d = detJson.result || {};

    hydrated.push({
      googlePlaceId: item.place_id,
      name: d.name || item.name,
      category,
      city,
      address: d.formatted_address || item.formatted_address || city,
      phone: d.international_phone_number || d.formatted_phone_number || '',
      rating: Number(d.rating ?? item.rating ?? 0),
      reviewCount: Number(d.user_ratings_total ?? item.user_ratings_total ?? 0),
      rawWebsite: d.website || '',
      googleMapsUri: d.url || '',
    });
  }

  return hydrated;
}

function buildOverpassTagClauses(category, lat, lon, radiusMeters = 5500) {
  const cat = String(category || '').toLowerCase();
  const around = `(around:${radiusMeters},${lat},${lon})`;

  if (cat.includes('cafe') || cat.includes('coffee') || cat.includes('bakery') || cat.includes('chai')) {
    return [
      `nwr["amenity"~"cafe|ice_cream"]${around};`,
      `nwr["shop"~"bakery|coffee|tea|pastry"]${around};`,
    ];
  }
  if (cat.includes('gym') || cat.includes('fitness') || cat.includes('yoga')) {
    return [
      `nwr["leisure"~"fitness_centre|sports_centre|fitness_station"]${around};`,
      `nwr["sport"~"fitness|gymnastics|yoga"]${around};`,
    ];
  }
  if (cat.includes('real estate') || cat.includes('property') || cat.includes('realty') || cat.includes('estate')) {
    return [
      `nwr["office"~"estate_agent|property_management|architect|construction_company"]${around};`,
      `nwr["shop"~"estate_agent"]${around};`,
    ];
  }
  if (cat.includes('clinic') || cat.includes('dental') || cat.includes('doctor') || cat.includes('physio') || cat.includes('hospital')) {
    return [
      `nwr["amenity"~"clinic|dentist|doctors|hospital|pharmacy"]${around};`,
      `nwr["healthcare"]${around};`,
    ];
  }
  if (cat.includes('salon') || cat.includes('beauty') || cat.includes('spa') || cat.includes('hair')) {
    return [
      `nwr["shop"~"hairdresser|beauty|cosmetics|massage"]${around};`,
      `nwr["amenity"~"spa"]${around};`,
    ];
  }
  if (cat.includes('restaurant') || cat.includes('food') || cat.includes('dhaba') || cat.includes('bistro')) {
    return [
      `nwr["amenity"~"restaurant|fast_food|food_court"]${around};`,
    ];
  }

  // Generic local business tag scan filtered by category tokens
  return [
    `nwr["amenity"]["name"]${around};`,
    `nwr["shop"]["name"]${around};`,
    `nwr["office"]["name"]${around};`,
  ];
}

function formatOsmAddress(tags = {}, fallbackCity = '') {
  if (tags['addr:full']) return tags['addr:full'];
  const parts = [
    tags['addr:housename'],
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:locality'],
    tags['addr:city'] || fallbackCity,
    tags['addr:postcode'],
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : fallbackCity;
}

/**
 * Free Real-World Scraper #1: OpenStreetMap Nominatim + Overpass API.
 * Requires zero API keys and pulls actual local businesses with addresses, phones & website tags.
 */
async function searchOpenStreetMapOverpass({ city, category }) {
  const geoUrl = new URL('https://nominatim.openstreetmap.org/search');
  geoUrl.searchParams.set('q', city);
  geoUrl.searchParams.set('format', 'jsonv2');
  geoUrl.searchParams.set('limit', '1');

  const geoRes = await fetch(geoUrl, {
    headers: {
      'User-Agent': 'BharatForge-AI-Agency/1.0 (local-lead-discovery)',
      'Accept-Language': 'en',
    },
    signal: AbortSignal.timeout(9_000),
  });
  if (!geoRes.ok) {
    throw new Error(`Nominatim HTTP ${geoRes.status}`);
  }
  const geoJson = await geoRes.json();
  const hit = Array.isArray(geoJson) ? geoJson[0] : null;
  if (!hit?.lat || !hit?.lon) {
    return [];
  }

  const lat = Number.parseFloat(hit.lat);
  const lon = Number.parseFloat(hit.lon);
  const clauses = buildOverpassTagClauses(category, lat, lon, 5500);
  const ql = `[out:json][timeout:18];(\n${clauses.join('\n')}\n);out center 45;`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  let elements = [];
  for (const endpoint of endpoints) {
    try {
      const ovRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'BharatForge-AI-Agency/1.0',
        },
        body: `data=${encodeURIComponent(ql)}`,
        signal: AbortSignal.timeout(16_000),
      });
      if (!ovRes.ok) continue;
      const ovJson = await ovRes.json();
      if (Array.isArray(ovJson.elements)) {
        elements = ovJson.elements;
        break;
      }
    } catch {
      // Try next Overpass mirror
    }
  }

  if (elements.length === 0) return [];

  const seen = new Set();
  const mapped = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const name = String(tags.name || tags['name:en'] || '').trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const elLat = el.lat ?? el.center?.lat ?? lat;
    const elLon = el.lon ?? el.center?.lon ?? lon;

    const rawWebsite =
      tags.website ||
      tags['contact:website'] ||
      tags.url ||
      tags['contact:instagram'] ||
      tags['contact:facebook'] ||
      '';

    const phone =
      tags.phone ||
      tags['contact:phone'] ||
      tags.mobile ||
      tags['contact:mobile'] ||
      tags['contact:whatsapp'] ||
      '';

    const mapsUri = `https://www.openstreetmap.org/?mlat=${elLat}&mlon=${elLon}#map=18/${elLat}/${elLon}`;

    mapped.push({
      googlePlaceId: `osm_${el.type}_${el.id}`,
      name,
      category,
      city,
      address: formatOsmAddress(tags, city),
      phone,
      rating: 0,
      reviewCount: 0,
      rawWebsite,
      googleMapsUri: mapsUri,
      sourceTag: 'OpenStreetMap',
    });

    if (mapped.length >= 22) break;
  }

  return mapped;
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function extractDdgTargetUrl(href) {
  try {
    if (href.includes('uddg=')) {
      const u = new URL(href.startsWith('http') ? href : `https://duckduckgo.com${href}`);
      return u.searchParams.get('uddg') || href;
    }
    return href;
  } catch {
    return href;
  }
}

/**
 * Free Real-World Scraper #2: Public DuckDuckGo HTML search for local listings
 * (finds Instagram / Justdial / directory-only businesses in the target city).
 * Gracefully returns [] if blocked/challenged or offline.
 */
async function searchDuckDuckGoPublic({ city, category }) {
  try {
    const query = `"${city}" ${category} (site:instagram.com OR site:justdial.com OR site:facebook.com)`;
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BharatForgeLeadResearch/1.0)',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(9_000),
    });

    if (!res.ok) return [];
    const html = await res.text();
    if (!html || /anomaly\.js|captcha|challenge/i.test(html)) {
      return [];
    }

    const linkRegex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    const results = [];
    let match;

    while ((match = linkRegex.exec(html)) !== null && results.length < 10) {
      const targetUrl = extractDdgTargetUrl(decodeHtmlEntities(match[1]));
      const rawTitle = decodeHtmlEntities(match[2]);
      if (!targetUrl || !rawTitle) continue;

      // Clean business name from social/Justdial titles
      const cleanName = rawTitle
        .split(/\s*[|•—–-]\s*/)[0]
        .replace(/\(@[^)]+\)/g, '')
        .replace(/\s+on Instagram$/i, '')
        .trim();

      if (!cleanName || cleanName.length < 3 || /justdial|instagram|facebook/i.test(cleanName)) {
        continue;
      }

      results.push({
        googlePlaceId: `ddg_${Buffer.from(targetUrl).toString('base64').slice(0, 18)}`,
        name: cleanName,
        category,
        city,
        address: city,
        phone: '',
        rating: 0,
        reviewCount: 0,
        rawWebsite: targetUrl,
        googleMapsUri: targetUrl,
        sourceTag: 'DuckDuckGo Public Search',
      });
    }

    return results;
  } catch {
    return [];
  }
}

const CITY_LOCALITIES = {
  jaipur: ['C-Scheme', 'Malviya Nagar', 'Vaishali Nagar', 'Raja Park', 'Mansarovar', 'Bani Park', 'MI Road', 'Tonk Road'],
  bengaluru: ['Indiranagar', 'Koramangala', 'HSR Layout', 'Jayanagar', 'Whitefield', 'Malleshwaram', 'JP Nagar'],
  bangalore: ['Indiranagar', 'Koramangala', 'HSR Layout', 'Jayanagar', 'Whitefield', 'Malleshwaram', 'JP Nagar'],
  mumbai: ['Bandra West', 'Andheri West', 'Powai', 'Lower Parel', 'Juhu', 'Dadar', 'Chembur'],
  delhi: ['Hauz Khas', 'Connaught Place', 'Saket', 'Rajouri Garden', 'Greater Kailash', 'Lajpat Nagar'],
  pune: ['Koregaon Park', 'Kothrud', 'Baner', 'Viman Nagar', 'FC Road', 'Wakad'],
  hyderabad: ['Jubilee Hills', 'Banjara Hills', 'Gachibowli', 'Madhapur', 'Kondapur', 'Secunderabad'],
  ahmedabad: ['SG Highway', 'Navrangpura', 'Satellite', 'Bodakdev', 'Prahlad Nagar', 'CG Road'],
};

const CATEGORY_CATALOG = {
  cafes: [
    { prefix: 'Chai & Kahani', suffix: 'Roastery', rating: 4.7, reviews: 312, web: '' },
    { prefix: 'Zaffran Courtyard', suffix: 'Cafe', rating: 4.6, reviews: 245, web: 'https://instagram.com/zaffrancourtyard' },
    { prefix: 'Tapri Brews &', suffix: 'Bistro', rating: 4.8, reviews: 540, web: 'https://tapribrews.in' },
    { prefix: 'Mitti Cup', suffix: 'Coffee Bar', rating: 4.5, reviews: 168, web: '' },
    { prefix: 'Saffron &', suffix: 'Sourdough', rating: 4.4, reviews: 129, web: 'https://www.justdial.com/saffron-sourdough' },
    { prefix: 'Verandah House', suffix: 'Artisan Cafe', rating: 4.6, reviews: 204, web: 'https://maps.google.com/?cid=889120' },
    { prefix: 'Kala Ghoda', suffix: 'Filter Coffee', rating: 4.3, reviews: 98, web: 'https://kalaghodacoffee.com' },
  ],
  gyms: [
    { prefix: 'Loha Fitness', suffix: 'Arena', rating: 4.7, reviews: 289, web: '' },
    { prefix: 'Prana Strength', suffix: '& Conditioning', rating: 4.6, reviews: 194, web: 'https://instagram.com/pranastrength' },
    { prefix: 'Apex Barbell', suffix: 'Club', rating: 4.8, reviews: 420, web: 'https://apexbarbell.in' },
    { prefix: 'Vajra CrossFit', suffix: 'Studio', rating: 4.5, reviews: 152, web: '' },
    { prefix: 'FitHub 24x7', suffix: 'Gymnasium', rating: 4.4, reviews: 175, web: 'https://www.justdial.com/fithub24x7' },
    { prefix: 'Aarogya Kettlebell', suffix: 'Box', rating: 4.6, reviews: 118, web: 'https://maps.google.com/?cid=714223' },
  ],
  'real estate': [
    { prefix: 'Rajwada Heritage', suffix: 'Estates', rating: 4.7, reviews: 146, web: '' },
    { prefix: 'Shubham Prime', suffix: 'Realty', rating: 4.5, reviews: 112, web: 'https://www.justdial.com/shubhamprimerealty' },
    { prefix: 'Aangan Spaces', suffix: 'Advisory', rating: 4.8, reviews: 210, web: 'https://aanganspaces.com' },
    { prefix: 'Nirman Infra', suffix: '& Homes', rating: 4.4, reviews: 87, web: '' },
    { prefix: 'Vasundhara Property', suffix: 'Consultants', rating: 4.6, reviews: 134, web: 'https://instagram.com/vasundharaproperty' },
    { prefix: 'Swastik Villa', suffix: 'Brokers', rating: 4.3, reviews: 64, web: 'https://maps.google.com/?cid=302914' },
  ],
  clinics: [
    { prefix: 'Sparsh Dental', suffix: '& Implant Studio', rating: 4.9, reviews: 342, web: '' },
    { prefix: 'Jeevan Jyoti', suffix: 'Physio Care', rating: 4.7, reviews: 185, web: 'https://www.justdial.com/jeevanjyotiphysio' },
    { prefix: 'Navjeevan Ortho', suffix: 'Clinic', rating: 4.8, reviews: 298, web: 'https://navjeevanortho.in' },
    { prefix: 'Aayu Skin &', suffix: 'Hair Wellness', rating: 4.6, reviews: 221, web: 'https://instagram.com/aayuskinwellness' },
    { prefix: 'Dr. Mehta', suffix: 'Family Healthcare', rating: 4.5, reviews: 164, web: '' },
  ],
  salons: [
    { prefix: 'Roop Kala', suffix: 'Unisex Salon', rating: 4.6, reviews: 230, web: 'https://instagram.com/roopkalasalon' },
    { prefix: 'Noor Studio', suffix: 'Hair & Makeup', rating: 4.8, reviews: 195, web: '' },
    { prefix: 'Keshav Grooming', suffix: 'Lounge', rating: 4.5, reviews: 142, web: 'https://www.justdial.com/keshavgrooming' },
    { prefix: 'Velvet Scissors', suffix: 'Luxury Salon', rating: 4.7, reviews: 310, web: 'https://velvetscissors.in' },
    { prefix: 'Apsara Bridal', suffix: '& Skin Studio', rating: 4.6, reviews: 176, web: '' },
  ],
};

function generateDemoDirectory({ city, category }) {
  const cleanCity = String(city || 'Jaipur').trim();
  const cityKey = cleanCity.toLowerCase();
  const cleanCat = String(category || 'Cafes').trim();
  const catLower = cleanCat.toLowerCase();

  let matchedLocalities = null;
  for (const [key, locs] of Object.entries(CITY_LOCALITIES)) {
    if (cityKey.includes(key)) {
      matchedLocalities = locs;
      break;
    }
  }
  const localities = matchedLocalities || [
    'Civil Lines',
    'Station Road',
    'Model Town',
    'MG Road',
    'Sector 14 Market',
    'Gandhi Nagar',
  ];

  let templates = null;
  for (const [key, list] of Object.entries(CATEGORY_CATALOG)) {
    if (catLower.includes(key) || key.includes(catLower.replace(/s$/, ''))) {
      templates = list;
      break;
    }
  }

  if (!templates) {
    const baseName = cleanCat.replace(/s$/i, '');
    templates = [
      { prefix: `${cleanCity} Royal`, suffix: baseName, rating: 4.7, reviews: 184, web: '' },
      { prefix: 'Shree Ganesh', suffix: `${baseName} Hub`, rating: 4.5, reviews: 132, web: 'https://instagram.com/ganeshhub' },
      { prefix: 'Prime Vista', suffix: `${baseName} Co.`, rating: 4.8, reviews: 260, web: 'https://primevista.in' },
      { prefix: 'Naya Daur', suffix: baseName, rating: 4.4, reviews: 96, web: 'https://www.justdial.com/nayadaur' },
      { prefix: 'Anandam', suffix: `${baseName} Studio`, rating: 4.6, reviews: 147, web: '' },
      { prefix: 'Bharati', suffix: `${baseName} Center`, rating: 4.3, reviews: 79, web: 'https://maps.google.com/?cid=554321' },
    ];
  }

  const cityHash = [...cleanCity].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  return templates.map((tpl, idx) => {
    const locality = localities[(idx + cityHash) % localities.length];
    const plotNo = 12 + ((cityHash + idx * 17) % 85);
    const phoneMid = String(8100 + ((cityHash * 13 + idx * 437) % 1800)).padStart(4, '0');
    const phoneTail = String(2100 + ((cityHash * 7 + idx * 613) % 7800)).padStart(4, '0');
    const slug = `${tpl.prefix}-${tpl.suffix}-${cleanCity}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

    return {
      googlePlaceId: `demo_${slug}`,
      name: `${tpl.prefix} ${tpl.suffix}`,
      category: cleanCat,
      city: cleanCity,
      address: `Plot ${plotNo}, ${locality}, ${cleanCity}`,
      phone: `+91 98${phoneMid} ${phoneTail}`,
      rating: tpl.rating,
      reviewCount: tpl.reviews,
      rawWebsite: tpl.web,
      googleMapsUri: `https://maps.google.com/?q=${encodeURIComponent(`${tpl.prefix} ${tpl.suffix} ${cleanCity}`)}`,
      sourceTag: 'Offline Demo Fallback',
    };
  });
}

/**
 * Discovers local businesses via:
 * 1) Google Places API (if GOOGLE_PLACES_API_KEY is configured)
 * 2) Free Public Scraper: OpenStreetMap Nominatim + Overpass API + DuckDuckGo Public Search
 * 3) Offline Localized Mock Dataset as final fallback if public endpoints return 0 results or are unreachable
 */
export async function discoverBusinessesWithoutWebsites({ city, category }) {
  const cfg = getConfig();
  let rawPlaces = [];
  let sourceMode = 'demo_scraper';
  const scraperNotes = [];

  if (cfg.googlePlacesApiKey) {
    rawPlaces = await searchGooglePlacesLive({
      city,
      category,
      apiKey: cfg.googlePlacesApiKey,
    });
    sourceMode = 'google_places_live';
  } else {
    const [osmResult, ddgResult] = await Promise.allSettled([
      searchOpenStreetMapOverpass({ city, category }),
      searchDuckDuckGoPublic({ city, category }),
    ]);

    const osmPlaces = osmResult.status === 'fulfilled' ? osmResult.value : [];
    const ddgPlaces = ddgResult.status === 'fulfilled' ? ddgResult.value : [];

    if (osmResult.status === 'rejected') {
      scraperNotes.push(`OSM Overpass unavailable (${osmResult.reason?.message || 'timeout'})`);
    }

    const mergedMap = new Map();
    for (const p of [...osmPlaces, ...ddgPlaces]) {
      const key = p.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!key || mergedMap.has(key)) continue;
      mergedMap.set(key, p);
    }

    rawPlaces = Array.from(mergedMap.values());

    if (osmPlaces.length > 0 && ddgPlaces.length > 0) {
      sourceMode = 'osm_ddg_live';
    } else if (osmPlaces.length > 0) {
      sourceMode = 'osm_overpass_live';
    } else if (ddgPlaces.length > 0) {
      sourceMode = 'ddg_public_live';
    } else {
      rawPlaces = generateDemoDirectory({ city, category });
      sourceMode = 'demo_scraper';
      scraperNotes.push('Public OSM/Web returned 0 matches or offline — used localized fallback directory');
    }
  }

  const qualifiedLeads = [];
  const excludedLeads = [];

  for (const place of rawPlaces) {
    const check = classifyBusinessUrl(place.rawWebsite, place.googleMapsUri);
    if (check.hasOfficialWebsite) {
      excludedLeads.push({
        name: place.name,
        website: check.sourceUrl,
        reason: check.reason,
      });
    } else {
      qualifiedLeads.push({
        googlePlaceId: place.googlePlaceId,
        name: place.name,
        category: place.category,
        city: place.city,
        address: place.address,
        phone: place.phone,
        rating: place.rating,
        reviewCount: place.reviewCount,
        websiteStatus: check.websiteStatus,
        sourceUrl: check.sourceUrl,
        notes: `${place.sourceTag ? `[${place.sourceTag}] ` : ''}${check.reason}`,
      });
    }
  }

  return {
    sourceMode,
    scraperNotes,
    totalScanned: rawPlaces.length,
    excludedCount: excludedLeads.length,
    excludedSample: excludedLeads.slice(0, 5),
    qualifiedLeads,
  };
}
