import { SCHEMES } from '../data/schemes.js';

/**
 * Structured eligibility engine.
 *
 * Given a user profile (a set of typed slots collected during the
 * conversation), it evaluates every scheme's declarative rules and returns
 * ranked matches with:
 *   - matched reasons  ("why you may qualify")
 *   - unknowns         ("details we should confirm")
 *   - blockers         (hard disqualifiers - scheme is dropped)
 *   - a personalised document checklist
 *   - a confidence score
 *
 * The engine is deterministic and fully testable - it does not depend on any
 * external AI service. The conversational layer sits on top of it.
 */

const norm = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v);

/**
 * @typedef {Object} Profile
 * @property {number} [age]
 * @property {'male'|'female'|'other'} [gender]
 * @property {string} [state]
 * @property {'rural'|'urban'} [residency]
 * @property {string} [occupation]
 * @property {string} [maritalStatus]
 * @property {number} [annualIncome]
 * @property {boolean} [bpl]
 * @property {number} [landHoldingAcres]
 * @property {string} [socialCategory]
 * @property {boolean} [hasBankAccount]
 * @property {boolean} [disability]
 * @property {boolean} [hasDaughterUnder10]
 */

const OCCUPATION_ALIASES = {
  farmer: ['farmer', 'kisan', 'krishak', 'agriculture', 'farming', 'cultivator', 'kheti'],
  labourer: ['labourer', 'laborer', 'labour', 'labor', 'mazdoor', 'worker', 'shramik'],
  daily_wage: ['daily wage', 'daily-wage', 'dailywage', 'diwasi', 'mazdoori', 'wage worker'],
  student: ['student', 'vidyarthi', 'studying', 'padhai', 'school', 'college'],
  unemployed: ['unemployed', 'bero zgar', 'berozgar', 'no work', 'jobless'],
  homemaker: ['homemaker', 'housewife', 'grihini', 'house wife'],
  domestic_worker: ['domestic', 'maid', 'gharelu'],
  artisan: ['artisan', 'craftsman', 'weaver', 'bunkar', 'carpenter', 'barhai'],
  vendor: ['vendor', 'hawker', 'street vendor', 'rehdi', 'thela'],
  other: ['other', 'anya', 'anything', 'everything'],
};

const MARITAL_ALIASES = {
  married: ['married', 'vivaahit', 'shaadi', 'shadi', 'vivah'],
  widowed: ['widow', 'widowed', 'vidhwa', 'vidhva', 'widower', 'beva'],
  single: ['single', 'unmarried', 'avivahit', 'kumari'],
  divorced: ['divorced', 'talaq', 'talak'],
  separated: ['separated', 'alag'],
};

const CATEGORY_ALIASES = {
  sc: ['sc', 'scheduled caste', 'dalit', 'anusoochit jati', 'harijan'],
  st: ['st', 'scheduled tribe', 'adivasi', 'anusoochit janjati'],
  obc: ['obc', 'other backward', 'pichhda'],
  minority: ['minority', 'alpsankhyak', 'muslim', 'christian', 'sikh', 'buddhist', 'jain', 'parsi'],
  ews: ['ews', 'economically weaker'],
  general: ['general', 'savarn', 'ur'],
};

const TOKEN_MAP = (() => {
  const map = new Map();
  const add = (group, field) => {
    for (const [key, aliases] of Object.entries(group)) {
      for (const alias of aliases) {
        if (!map.has(alias)) map.set(alias, {});
        map.get(alias)[field] = key;
      }
    }
  };
  add(OCCUPATION_ALIASES, 'occupation');
  add(MARITAL_ALIASES, 'maritalStatus');
  add(CATEGORY_ALIASES, 'socialCategory');
  return map;
})();

/** Normalise a free-text phrase to a canonical token for a given field. */
export function normaliseEnum(field, value) {
  const v = norm(value);
  if (!v) return undefined;
  const entry = TOKEN_MAP.get(v);
  if (entry && entry[field]) return entry[field];
  // partial / substring match
  for (const [alias, fields] of TOKEN_MAP.entries()) {
    if (fields[field] && (v.includes(alias) || alias.includes(v)) && v.length >= 3) {
      return fields[field];
    }
  }
  return value;
}

export function normaliseProfile(raw = {}) {
  const p = { ...raw };
  if (p.gender) {
    const g = norm(p.gender);
    p.gender = g.startsWith('f') || g.includes('mahila') || g.includes('woman') ? 'female'
      : g.startsWith('m') || g.includes('purush') || g.includes('man') && !g.includes('woman') ? 'male'
      : 'other';
  }
  if (p.maritalStatus) p.maritalStatus = normaliseEnum('maritalStatus', p.maritalStatus);
  if (p.occupation) p.occupation = normaliseEnum('occupation', p.occupation);
  if (p.socialCategory) p.socialCategory = normaliseEnum('socialCategory', p.socialCategory);
  if (p.residency) {
    const r = norm(p.residency);
    p.residency = r.includes('rural') || r.includes('village') || r.includes('gaon') ? 'rural'
      : r.includes('urban') || r.includes('city') || r.includes('shahr') || r.includes('town') ? 'urban'
      : p.residency;
  }
  if (p.age != null) p.age = Number(p.age);
  if (p.annualIncome != null) p.annualIncome = Number(p.annualIncome);
  if (p.landHoldingAcres != null) p.landHoldingAcres = Number(p.landHoldingAcres);
  return p;
}

const fmtLakh = (n) => {
  if (n == null) return '';
  if (n >= 100000) return `₹${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)} lakh`;
  return `₹${n.toLocaleString('en-IN')}`;
};

function evaluateScheme(scheme, profile) {
  const e = scheme.eligibility || {};
  const matched = [];
  const unknown = [];
  const failed = [];

  // ---- Age ----
  if (e.ageMin != null || e.ageMax != null) {
    if (profile.age == null) {
      unknown.push({
        key: 'age',
        en: 'Your exact age (needed to confirm the age window).',
        hi: 'आपकी सही आयु (आयु सीमा की पुष्टि हेतु आवश्यक)।',
      });
    } else if ((e.ageMin != null && profile.age < e.ageMin) || (e.ageMax != null && profile.age > e.ageMax)) {
      const label = e.ageMin != null && e.ageMax != null ? `${e.ageMin}-${e.ageMax} years`
        : e.ageMin != null ? `at least ${e.ageMin} years` : `up to ${e.ageMax} years`;
      failed.push({ key: 'age', en: `Age must be ${label}.`, hi: `आयु ${label} होनी चाहिए।` });
    } else {
      const label = e.ageMin != null && e.ageMax != null ? `${e.ageMin}-${e.ageMax} years`
        : e.ageMin != null ? `${e.ageMin} years or above` : `up to ${e.ageMax} years`;
      matched.push({ key: 'age', en: `Your age (${profile.age}) is within the ${label} window.`, hi: `आपकी आयु (${profile.age}) ${label} सीमा में है।` });
    }
  }

  // ---- Gender ----
  if (e.gender && e.gender !== 'any') {
    if (!profile.gender) {
      unknown.push({ key: 'gender', en: `This scheme is for ${e.gender} applicants.`, hi: `यह योजना ${e.gender === 'female' ? 'महिला' : 'पुरुष'} आवेदकों हेतु है।` });
    } else if (profile.gender !== e.gender) {
      failed.push({ key: 'gender', en: `Only ${e.gender} applicants are eligible.`, hi: `केवल ${e.gender === 'female' ? 'महिला' : 'पुरुष'} आवेदक पात्र हैं।` });
    } else {
      matched.push({ key: 'gender', en: `Open to ${e.gender} applicants, as you are.`, hi: `आपकी तरह ${e.gender === 'female' ? 'महिला' : 'पुरुष'} आवेदकों हेतु उपलब्ध।` });
    }
  }

  // ---- Marital status ----
  if (Array.isArray(e.maritalStatus) && e.maritalStatus.length) {
    if (!profile.maritalStatus) {
      unknown.push({ key: 'maritalStatus', en: `Marital status must be one of: ${e.maritalStatus.join(', ')}.`, hi: `वैवाहिक स्थिति इनमें से एक होनी चाहिए: ${e.maritalStatus.join(', ')}।` });
    } else if (!e.maritalStatus.includes(profile.maritalStatus)) {
      failed.push({ key: 'maritalStatus', en: `Applicant must be ${e.maritalStatus.join('/')}.`, hi: `आवेदक ${e.maritalStatus.join('/')} होना चाहिए।` });
    } else {
      matched.push({ key: 'maritalStatus', en: `Designed for ${profile.maritalStatus} applicants.`, hi: `${profile.maritalStatus} आवेदकों हेतु बनाई गई योजना।` });
    }
  }

  // ---- Occupation ----
  if (Array.isArray(e.occupation) && e.occupation.length && !e.occupation.includes('any')) {
    if (!profile.occupation) {
      unknown.push({ key: 'occupation', en: `Relevant if your occupation is: ${e.occupation.join(', ')}.`, hi: `यदि आपका व्यवसाय इनमें से है: ${e.occupation.join(', ')}।` });
    } else if (!e.occupation.includes(profile.occupation) && !e.occupation.includes('any')) {
      // soft-fail: some schemes (like MGNREGA) allow a broad set; treat mismatch as blocker only if truly disjoint
      failed.push({ key: 'occupation', en: `Targeted at: ${e.occupation.join(', ')}.`, hi: `लक्षित वर्ग: ${e.occupation.join(', ')}।` });
    } else {
      matched.push({ key: 'occupation', en: `Your occupation (${profile.occupation}) fits the target group.`, hi: `आपका व्यवसाय (${profile.occupation}) लक्षित समूह से मेल खाता है।` });
    }
  }

  // ---- Income ceiling ----
  if (e.incomeMaxAnnual != null) {
    if (profile.annualIncome == null) {
      unknown.push({ key: 'annualIncome', en: `Annual family income should be under ${fmtLakh(e.incomeMaxAnnual)}.`, hi: `वार्षिक पारिवारिक आय ${fmtLakh(e.incomeMaxAnnual)} से कम होनी चाहिए।` });
    } else if (profile.annualIncome > e.incomeMaxAnnual) {
      failed.push({ key: 'annualIncome', en: `Income must not exceed ${fmtLakh(e.incomeMaxAnnual)}.`, hi: `आय ${fmtLakh(e.incomeMaxAnnual)} से अधिक नहीं होनी चाहिए।` });
    } else {
      matched.push({ key: 'annualIncome', en: `Your income is within the ${fmtLakh(e.incomeMaxAnnual)} ceiling.`, hi: `आपकी आय ${fmtLakh(e.incomeMaxAnnual)} सीमा के भीतर है।` });
    }
  }

  // ---- Land holding ----
  if (e.landHoldingMaxAcres != null) {
    if (profile.landHoldingAcres == null) {
      unknown.push({ key: 'landHoldingAcres', en: `Cultivable land holding should be up to ${e.landHoldingMaxAcres} acres.`, hi: `कृषि योग्य भूमि ${e.landHoldingMaxAcres} एकड़ तक होनी चाहिए।` });
    } else if (profile.landHoldingAcres > e.landHoldingMaxAcres) {
      failed.push({ key: 'landHoldingAcres', en: `Land holding must not exceed ${e.landHoldingMaxAcres} acres.`, hi: `भूमि जोत ${e.landHoldingMaxAcres} एकड़ से अधिक नहीं होनी चाहिए।` });
    } else {
      matched.push({ key: 'landHoldingAcres', en: `Your land holding is within the small/marginal limit.`, hi: `आपकी भूमि जोत लघु/सीमांत सीमा के भीतर है।` });
    }
  }

  // ---- Social category ----
  if (Array.isArray(e.socialCategory) && e.socialCategory.length) {
    if (!profile.socialCategory) {
      unknown.push({ key: 'socialCategory', en: `Meant for: ${e.socialCategory.join(', ').toUpperCase()}.`, hi: `इनके लिए: ${e.socialCategory.join(', ').toUpperCase()}।` });
    } else if (!e.socialCategory.includes(profile.socialCategory)) {
      failed.push({ key: 'socialCategory', en: `Reserved for ${e.socialCategory.join('/').toUpperCase()} applicants.`, hi: `${e.socialCategory.join('/').toUpperCase()} आवेदकों हेतु आरक्षित।` });
    } else {
      matched.push({ key: 'socialCategory', en: `You belong to a covered category (${profile.socialCategory.toUpperCase()}).`, hi: `आप एक शामिल वर्ग (${profile.socialCategory.toUpperCase()}) से हैं।` });
    }
  }

  // ---- BPL ----
  if (e.bplRequired) {
    if (profile.bpl == null) {
      unknown.push({ key: 'bpl', en: 'A Below Poverty Line (BPL) / eligible household is required.', hi: 'बीपीएल / पात्र परिवार होना आवश्यक है।' });
    } else if (!profile.bpl) {
      failed.push({ key: 'bpl', en: 'Applicant must belong to a BPL household.', hi: 'आवेदक को बीपीएल परिवार से होना चाहिए।' });
    } else {
      matched.push({ key: 'bpl', en: 'Your household is BPL / SECC-listed.', hi: 'आपका परिवार बीपीएल / एसईसीसी सूचीबद्ध है।' });
    }
  }

  // ---- Residency ----
  if (e.residency && e.residency !== 'any') {
    if (!profile.residency) {
      unknown.push({ key: 'residency', en: `Requires a ${e.residency} residence.`, hi: `${e.residency === 'rural' ? 'ग्रामीण' : 'शहरी'} निवास आवश्यक है।` });
    } else if (profile.residency !== e.residency) {
      failed.push({ key: 'residency', en: `Only ${e.residency} residents are eligible.`, hi: `केवल ${e.residency === 'rural' ? 'ग्रामीण' : 'शहरी'} निवासी पात्र हैं।` });
    } else {
      matched.push({ key: 'residency', en: `You are a ${e.residency} resident, as required.`, hi: `आप ${e.residency === 'rural' ? 'ग्रामीण' : 'शहरी'} निवासी हैं, जैसा आवश्यक है।` });
    }
  }

  // ---- Special: daughter under 10 (Sukanya Samriddhi) ----
  if (e.dependsOnDependent) {
    if (profile.hasDaughterUnder10 == null) {
      unknown.push({ key: 'hasDaughterUnder10', en: 'Applies if you have a daughter below 10 years.', hi: 'यदि आपकी 10 वर्ष से छोटी बेटी है तो लागू।' });
    } else if (!profile.hasDaughterUnder10) {
      failed.push({ key: 'hasDaughterUnder10', en: 'Requires a girl child below 10 years.', hi: '10 वर्ष से छोटी बालिका आवश्यक।' });
    } else {
      matched.push({ key: 'hasDaughterUnder10', en: 'You have a daughter below 10 - eligible to open this account.', hi: 'आपकी 10 वर्ष से छोटी बेटी है - यह खाता खोलने हेतु पात्र।' });
    }
  }

  const total = matched.length + unknown.length + failed.length;
  const confidence = total === 0 ? 60 : Math.round((matched.length / total) * 100 + (unknown.length ? 8 : 0));
  const eligible = failed.length === 0;
  const status = !eligible ? 'not_eligible' : unknown.length > 0 ? 'likely' : 'eligible';

  return {
    eligible,
    status,
    matched,
    unknown,
    failed,
    confidence: Math.min(confidence, 99),
  };
}

/**
 * Rank all schemes for a profile.
 * @param {Profile} rawProfile
 * @param {{ includeIneligible?: boolean }} [opts]
 */
export function recommendSchemes(rawProfile, opts = {}) {
  const profile = normaliseProfile(rawProfile);
  const results = SCHEMES.map((scheme) => {
    const evalRes = evaluateScheme(scheme, profile);
    return { scheme, ...evalRes };
  });

  const rank = { eligible: 0, likely: 1, not_eligible: 2 };
  const visible = opts.includeIneligible ? results : results.filter((r) => r.eligible);

  visible.sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    if (b.matched.length !== a.matched.length) return b.matched.length - a.matched.length;
    return b.confidence - a.confidence;
  });

  return {
    profile,
    total: results.length,
    eligibleCount: results.filter((r) => r.eligible).length,
    recommendations: visible,
    all: results,
  };
}

/** Build the personalised document checklist from the recommended schemes. */
export function buildDocumentChecklist(recommendations, lang = 'en') {
  const map = new Map();
  for (const rec of recommendations) {
    for (const doc of rec.scheme.documents || []) {
      const key = (doc.en || '').toLowerCase();
      if (!map.has(key)) map.set(key, { en: doc.en, hi: doc.hi, schemes: [] });
      map.get(key).schemes.push(rec.scheme.name[lang] || rec.scheme.name.en);
    }
  }
  return [...map.values()].sort((a, b) => b.schemes.length - a.schemes.length);
}
