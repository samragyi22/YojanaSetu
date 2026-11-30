import { chat, isAiEnabled, parseJsonLoose } from './ai.js';
import { normaliseEnum, normaliseProfile, recommendSchemes, buildDocumentChecklist } from './eligibility.js';

/**
 * Conversational intake engine.
 *
 * Strategy: a deterministic, fully testable slot-filling state machine does
 * the heavy lifting (one question at a time, confirmation before saving,
 * never silently assuming personal data). When an AI provider is configured it
 * is used to (a) understand free-form / code-mixed utterances more richly and
 * (b) rephrase questions naturally. Without a provider the engine still works
 * end-to-end using rule-based NLU and bilingual templates.
 */

export const STATES = [
  ['andhra pradesh', 'आंध्र प्रदेश'], ['arunachal pradesh', 'अरुणाचल प्रदेश'], ['assam', 'असम'],
  ['bihar', 'बिहार'], ['chhattisgarh', 'छत्तीसगढ़'], ['goa', 'गोवा'], ['gujarat', 'गुजरात'],
  ['haryana', 'हरियाणा'], ['himachal pradesh', 'हिमाचल प्रदेश'], ['jharkhand', 'झारखंड'],
  ['karnataka', 'कर्नाटक'], ['kerala', 'केरल'], ['madhya pradesh', 'मध्य प्रदेश'],
  ['maharashtra', 'महाराष्ट्र'], ['manipur', 'मणिपुर'], ['meghalaya', 'मेघालय'], ['mizoram', 'मिज़ोरम'],
  ['nagaland', 'नागालैंड'], ['odisha', 'ओडिशा'], ['punjab', 'पंजाब'], ['rajasthan', 'राजस्थान'],
  ['sikkim', 'सिक्किम'], ['tamil nadu', 'तमिलनाडु'], ['telangana', 'तेलंगाना'], ['tripura', 'त्रिपुरा'],
  ['uttar pradesh', 'उत्तर प्रदेश'], ['uttarakhand', 'उत्तराखंड'], ['west bengal', 'पश्चिम बंगाल'],
  ['delhi', 'दिल्ली'], ['jammu and kashmir', 'जम्मू और कश्मीर'], ['ladakh', 'लद्दाख'],
  ['puducherry', 'पुदुचेरी'], ['chandigarh', 'चंडीगढ़'], ['goa', 'गोवा'],
];

export const LABELS = {
  residency: { rural: { hi: 'गाँव', en: 'village' }, urban: { hi: 'शहर', en: 'city' } },
  gender: { female: { hi: 'महिला', en: 'female' }, male: { hi: 'पुरुष', en: 'male' }, other: { hi: 'अन्य', en: 'other' } },
  maritalStatus: {
    married: { hi: 'विवाहित', en: 'married' }, widowed: { hi: 'विधवा/विधुर', en: 'widowed' },
    single: { hi: 'अविवाहित', en: 'unmarried' }, divorced: { hi: 'तलाकशुदा', en: 'divorced' },
    separated: { hi: 'अलग रहते हैं', en: 'separated' },
  },
  occupation: {
    farmer: { hi: 'खेती/किसान', en: 'farming' }, labourer: { hi: 'मज़दूरी', en: 'labour' },
    daily_wage: { hi: 'दिहाड़ी मज़दूरी', en: 'daily-wage work' }, student: { hi: 'पढ़ाई', en: 'studying' },
    unemployed: { hi: 'बेरोज़गार', en: 'unemployed' }, homemaker: { hi: 'घर का काम', en: 'homemaker' },
    domestic_worker: { hi: 'घरेलू काम', en: 'domestic work' }, artisan: { hi: 'हस्तशिल्प/कारीगरी', en: 'artisan work' },
    vendor: { hi: 'रेहड़ी-पटरी', en: 'vending' }, other: { hi: 'अन्य काम', en: 'other work' },
  },
  socialCategory: {
    general: { hi: 'सामान्य', en: 'General' }, obc: { hi: 'ओबीसी', en: 'OBC' }, sc: { hi: 'एससी', en: 'SC' },
    st: { hi: 'एसटी', en: 'ST' }, minority: { hi: 'अल्पसंख्यक', en: 'Minority' }, ews: { hi: 'ईडब्ल्यूएस', en: 'EWS' },
  },
  boolean: { true: { hi: 'हाँ', en: 'yes' }, false: { hi: 'नहीं', en: 'no' } },
};

export const SLOTS = [
  {
    key: 'state', type: 'state', required: true,
    q: { hi: 'नमस्ते! सबसे पहले बताइए, आप किस राज्य में रहते हैं?', en: 'Hello! First, which state do you live in?' },
  },
  {
    key: 'residency', type: 'enum', required: true, options: ['rural', 'urban'],
    q: { hi: 'आप गाँव में रहते हैं या शहर में?', en: 'Do you live in a village or in a city?' },
  },
  {
    key: 'age', type: 'number', required: true, min: 1, max: 120,
    q: { hi: 'आपकी उम्र कितनी है?', en: 'How old are you?' },
  },
  {
    key: 'gender', type: 'enum', required: true, options: ['female', 'male'],
    q: { hi: 'आप महिला हैं या पुरुष?', en: 'Are you female or male?' },
  },
  {
    key: 'maritalStatus', type: 'enum', required: true, options: ['married', 'widowed', 'single', 'divorced', 'separated'],
    q: { hi: 'आपकी वैवाहिक स्थिति क्या है — विवाहित, विधवा/विधुर, या अविवाहित?', en: 'What is your marital status — married, widowed, or unmarried?' },
  },
  {
    key: 'occupation', type: 'enum', required: true,
    options: ['farmer', 'labourer', 'daily_wage', 'student', 'unemployed', 'homemaker', 'domestic_worker', 'artisan', 'vendor', 'other'],
    q: { hi: 'आप क्या काम करते हैं — खेती, मज़दूरी, नौकरी, पढ़ाई, या घर का काम?', en: 'What do you do for a living — farming, labour, a job, studying, or household work?' },
  },
  {
    key: 'landHoldingAcres', type: 'number', required: true, min: 0, max: 100, decimals: true,
    condition: (p) => p.occupation === 'farmer',
    q: { hi: 'आपके पास लगभग कितनी एकड़ ज़मीन है?', en: 'About how many acres of land do you own?' },
  },
  {
    key: 'annualIncome', type: 'income', required: true,
    q: { hi: 'आपके परिवार की सालाना आय लगभग कितनी है?', en: "Roughly what is your family's annual income?" },
  },
  {
    key: 'bpl', type: 'boolean', required: true,
    q: { hi: 'क्या आपके परिवार के पास बीपीएल (गरीबी रेखा) कार्ड या राशन कार्ड बना है?', en: 'Does your family have a BPL (below poverty line) card or ration card?' },
  },
  {
    key: 'socialCategory', type: 'enum', required: false, options: ['general', 'obc', 'sc', 'st', 'minority', 'ews'],
    q: { hi: 'आप किस वर्ग से हैं — सामान्य, ओबीसी, एससी, एसटी, या अल्पसंख्यक?', en: 'Which category do you belong to — General, OBC, SC, ST, or Minority?' },
  },
  {
    key: 'hasBankAccount', type: 'boolean', required: true,
    q: { hi: 'क्या आपके नाम पर बैंक खाता है?', en: 'Do you have a bank account in your name?' },
  },
  {
    key: 'hasDaughterUnder10', type: 'boolean', required: false,
    condition: (p) => p.gender === 'female',
    q: { hi: 'क्या आपकी 10 साल से छोटी कोई बेटी है?', en: 'Do you have a daughter below 10 years of age?' },
  },
];

const SLOT_BY_KEY = Object.fromEntries(SLOTS.map((s) => [s.key, s]));

// ---------------------------------------------------------------------------
// Parsing helpers
// ---------------------------------------------------------------------------

const EN_NUM = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const HI_NUM = {
  shunya: 0, ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9,
  das: 10, dus: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17,
  atharah: 18, unnis: 19, bees: 20, bis: 20, pachees: 25, tees: 30, paintees: 35, chalees: 40, paintalis: 45,
  pachas: 50, pachpan: 55, saath: 60, pachsath: 65, sattar: 70, pachattar: 75, assi: 80, pachasi: 85,
  nabbe: 90, pachanve: 95, sau: 100,
};

const YES = ['haan', 'han', 'ha', 'ji', 'ji haan', 'haan ji', 'yes', 'yeah', 'yep', 'yup', 'bilkul', 'sahi', 'sahi hai',
  'theek hai', 'thik hai', 'ok', 'okay', 'hoga', 'hai', 'bana hai', 'kar sakte'];
const NO = ['nahi', 'nahin', 'na', 'no', 'nope', 'bilkul nahi', 'nahi hai', 'nai', 'galat', 'wrong', 'incorrect', 'mat'];

const scanNumber = (text, { min = 0, max = 200, decimals = false } = {}) => {
  const digitRe = decimals ? /(\d+(?:\.\d+)?)/ : /(\d+)/;
  const digits = text.match(digitRe);
  if (digits) {
    const n = Number(digits[1]);
    if (n >= min && n <= max) return n;
  }
  const tokens = text.toLowerCase().replace(/[^a-z\u0900-\u097F\s]/g, ' ').split(/\s+/);
  for (const t of tokens) {
    const n = EN_NUM[t] ?? HI_NUM[t];
    if (n != null && n >= min && n <= max) return n;
  }
  return null;
};

const parseIncome = (text) => {
  const t = text.toLowerCase();
  const numMatch = t.match(/(\d[\d,]*(?:\.\d+)?)/);
  let value = numMatch ? Number(numMatch[1].replace(/,/g, '')) : null;
  if (value == null) {
    const tokens = t.replace(/[^\w\s\u0900-\u097F]/g, ' ').split(/\s+/);
    for (const tok of tokens) {
      const n = EN_NUM[tok] ?? HI_NUM[tok];
      if (n != null) { value = n; break; }
    }
  }
  if (value == null) return null;
  if (/lakh|लाख|lac\b/.test(t)) value *= 100000;
  else if (/hazaar|hajar|हज़ार|हजार|thousand|\bk\b/.test(t)) value *= 1000;
  if (/mahina|mahine|monthly|महीना|महीने|per month|mah\b/.test(t)) value *= 12;
  if (/hafte|weekly|सप्ताह|hafte mein/.test(t)) value *= 52;
  return Math.round(value);
};

const parseBoolean = (text) => {
  const t = ` ${text.toLowerCase().replace(/[^\w\s\u0900-\u097F]/g, ' ')} `;
  const has = (arr) => arr.some((w) => t.includes(` ${w} `));
  if (has(NO)) return false;
  if (has(YES)) return true;
  if (/नहीं|nahi|nahin/.test(t)) return false;
  if (/हाँ|हां|haan/.test(t)) return true;
  return null;
};

export function matchState(text) {
  const t = text.toLowerCase();
  for (const [en, hi] of STATES) {
    if (t.includes(en)) return toTitle(en);
    if (t.includes(hi)) return toTitle(en);
  }
  return null;
}

const toTitle = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

// ---------------------------------------------------------------------------
// Rule-based slot extraction
// ---------------------------------------------------------------------------

export function extractWithRules(text, currentSlot) {
  const out = {};
  const t = text.toLowerCase();

  // Explicit, high-signal keywords anywhere in the sentence.
  const state = matchState(text);
  if (state) out.state = state;

  const residency = normaliseEnum('residency', /gaon|village|गाँव|गांव/.test(t) ? 'rural' : /shahr|shehar|city|शहर|town|kasba/.test(t) ? 'urban' : '');
  if (residency) out.residency = residency;

  if (/vidhwa|vidhva|widow|विधवा|विधुर|bewa/.test(t)) { out.maritalStatus = 'widowed'; if (!out.gender) out.gender = 'female'; }
  else if (/talaq|divorce|तलाक/.test(t)) out.maritalStatus = 'divorced';
  else if (/(alag|separated)/.test(t)) out.maritalStatus = 'separated';
  else if (/shaadi|shadi|vivaah|vivah|married|विवाहित|शादी/.test(t)) out.maritalStatus = 'married';
  else if (/avivahit|unmarried|single|अविवाहित|कुंवारी|kunwari/.test(t)) out.maritalStatus = 'single';

  if (/महिला|mahila|female|aurat|woman|ladki|स्त्री/.test(t)) out.gender = 'female';
  else if (/पुरुष|purush|male|\bman\b|aadmi|आदमी/.test(t)) out.gender = 'male';

  for (const key of ['farmer', 'labourer', 'daily_wage', 'student', 'unemployed', 'homemaker', 'domestic_worker', 'artisan', 'vendor']) {
    const aliases = {
      farmer: /kisan|kheti|khet|farmer|खेती|किसान|खेत/, labourer: /mazdoor|labour|labor|मज़दूर|मजदूर|श्रमिक/,
      daily_wage: /daily wage|dihadi|dihari|दिहाड़ी/, student: /student|padhai|padhta|vidyarthi|पढ़ाई|छात्र|विद्यार्थी|स्कूल|कॉलेज/,
      unemployed: /berozgar|bero zgar|unemployed|बेरोज़गार|बेरोजगार/, homemaker: /grihini|housewife|ghar ka kaam|गृहिणी|घर का काम|हाउसवाइफ/,
      domestic_worker: /gharelu|domestic|maid|घरेलू|नौकरानी/, artisan: /bunkar|weaver|craft|karigar|कारीगर|बुनकर|शिल्प/,
      vendor: /rehdi|thela|hawker|vendor|रेहड़ी|ठेला|फेरी/,
    };
    if (aliases[key].test(t)) { out.occupation = key; break; }
  }

  // Category keywords
  if (/\bsc\b|अनुसूचित जाति|dalit|दलित/.test(t)) out.socialCategory = 'sc';
  else if (/\bst\b|अनुसूचित जनजाति|adivasi|आदिवासी/.test(t)) out.socialCategory = 'st';
  else if (/\bobc\b|ओबीसी|पिछड़ा/.test(t)) out.socialCategory = 'obc';
  else if (/minority|अल्पसंख्यक|muslim|मुस्लिम|christian|ईसाई|sikh|सिख/.test(t)) out.socialCategory = 'minority';
  else if (/\bews\b/.test(t)) out.socialCategory = 'ews';
  else if (/\bgeneral\b|सामान्य|सवर्ण/.test(t)) out.socialCategory = 'general';

  // BPL / ration card explicit mention
  if (/\bbpl\b|गरीबी रेखा|antyodaya|अंत्योदय|राशन कार्ड|ration card/.test(t)) out.bpl = true;

  // Current-slot, type-aware parsing (fills in numbers / booleans reliably)
  if (currentSlot) {
    const def = SLOT_BY_KEY[currentSlot];
    if (def) {
      if (def.type === 'number') {
        const n = scanNumber(text, { min: def.min ?? 0, max: def.max ?? 200, decimals: def.decimals });
        if (n != null) out[def.key] = n;
      } else if (def.type === 'income') {
        const n = parseIncome(text);
        if (n != null) out[def.key] = n;
      } else if (def.type === 'boolean') {
        const b = parseBoolean(text);
        if (b != null) out[def.key] = b;
      } else if (def.type === 'enum') {
        const norm = normaliseEnum(def.key, text);
        if (def.options.includes(norm)) out[def.key] = norm;
      } else if (def.type === 'state' && !out.state) {
        const s = matchState(text);
        if (s) out.state = s;
      }
    }
  }

  // Age anywhere when "saal/age/umar/saal ki" present
  if (out.age == null && /saal|saal ki|umar|umr|age|वर्ष|साल|उम्र/.test(t)) {
    const n = scanNumber(text, { min: 1, max: 120 });
    if (n != null) out.age = n;
  }
  // Income anywhere when income keywords present
  if (out.annualIncome == null && /aay|aay|income|kamai|kamata|कमाई|आय|आमदनी/.test(t)) {
    const n = parseIncome(text);
    if (n != null) out.annualIncome = n;
  }
  // Land anywhere
  if (out.landHoldingAcres == null && /zameen|jameen|bigha|ekad|acre|जमीन|ज़मीन|एकड़|बीघा/.test(t)) {
    const n = scanNumber(text, { min: 0, max: 100, decimals: true });
    if (n != null) out.landHoldingAcres = /hectare|हेक्टेयर/.test(t) ? Math.round(n * 2.471 * 100) / 100 : n;
  }
  // Bank account
  if (out.hasBankAccount == null && /bank account|bank khata|खाता|account|passbook|pass book|बैंक/.test(t)) {
    const b = parseBoolean(text);
    if (b != null) out.hasBankAccount = b;
  }
  // Daughter
  if (out.hasDaughterUnder10 == null && /beti|बेटी|daughter|ladki|बच्ची/.test(t)) {
    const b = parseBoolean(text);
    if (b != null) out.hasDaughterUnder10 = b;
  }

  return { ...normaliseProfile(out) };
}

// ---------------------------------------------------------------------------
// Optional LLM-assisted extraction
// ---------------------------------------------------------------------------

const SLOT_SCHEMA_HINT = `state (Indian state name), residency ("rural"|"urban"), age (integer 1-120), gender ("female"|"male"), maritalStatus ("married"|"widowed"|"single"|"divorced"|"separated"), occupation (one of "farmer","labourer","daily_wage","student","unemployed","homemaker","domestic_worker","artisan","vendor","other"), landHoldingAcres (number, acres), annualIncome (integer, rupees per year), bpl (true|false), socialCategory ("general"|"obc"|"sc"|"st"|"minority"|"ews"), hasBankAccount (true|false), hasDaughterUnder10 (true|false)`;

export async function extractWithLLM(text, { currentSlot, profile } = {}) {
  if (!isAiEnabled()) return {};
  const system = [
    'You extract structured profile information from a rural Indian citizen\'s spoken answer (Hindi, Hinglish or a regional language).',
    'Return ONLY a JSON object. Include a key only if the user clearly stated it. Never guess. Normalise values to the allowed set.',
    `Allowed keys and values: ${SLOT_SCHEMA_HINT}.`,
  ].join(' ');
  const user = `Profile known so far: ${JSON.stringify(profile || {})}\nThe assistant just asked about: ${currentSlot || 'general info'}\nCitizen said: "${text}"\nReturn JSON only.`;
  try {
    const raw = await chat([{ role: 'user', content: user }], { system, json: true, temperature: 0, maxTokens: 300 });
    const parsed = parseJsonLoose(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (!SLOT_BY_KEY[k]) continue;
      if (v === null || v === '' || v === undefined) continue;
      clean[k] = v;
    }
    return normaliseProfile(clean);
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

const fmtMoney = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

export function labelFor(slotKey, value, lang = 'hi') {
  const l = lang === 'en' ? 'en' : 'hi';
  if (slotKey === 'annualIncome') return `${fmtMoney(value)}`;
  if (slotKey === 'state') return String(value);
  if (slotKey === 'age') return l === 'hi' ? `${value} वर्ष` : `${value} years`;
  if (slotKey === 'landHoldingAcres') return l === 'hi' ? `${value} एकड़` : `${value} acres`;
  const map = LABELS[slotKey];
  if (!map) return String(value);
  const key = typeof value === 'boolean' ? String(value) : value;
  return map[key] ? map[key][l] : String(value);
}

/** Which slot should we ask next, given the committed profile? */
export function getNextSlot(profile) {
  for (const slot of SLOTS) {
    if (profile[slot.key] != null) continue;
    if (slot.condition && !slot.condition(profile)) continue;
    return slot;
  }
  return null;
}

function pendingSummary(pending, lang) {
  const parts = [];
  for (const [k, v] of Object.entries(pending)) {
    const def = SLOT_BY_KEY[k];
    if (!def) continue;
    const name = {
      state: { hi: 'राज्य', en: 'state' }, residency: { hi: 'निवास', en: 'residence' },
      age: { hi: 'उम्र', en: 'age' }, gender: { hi: 'लिंग', en: 'gender' },
      maritalStatus: { hi: 'वैवाहिक स्थिति', en: 'marital status' }, occupation: { hi: 'काम', en: 'occupation' },
      landHoldingAcres: { hi: 'ज़मीन', en: 'land' }, annualIncome: { hi: 'वार्षिक आय', en: 'annual income' },
      bpl: { hi: 'बीपीएल/राशन कार्ड', en: 'BPL/ration card' }, socialCategory: { hi: 'वर्ग', en: 'category' },
      hasBankAccount: { hi: 'बैंक खाता', en: 'bank account' }, hasDaughterUnder10: { hi: 'बेटी (10 से कम)', en: 'daughter under 10' },
    }[k];
    if (!name) continue;
    parts.push(`${name[lang === 'en' ? 'en' : 'hi']}: ${labelFor(k, v, lang)}`);
  }
  return parts;
}

export function confirmationPrompt(pending, lang = 'hi') {
  const parts = pendingSummary(pending, lang);
  if (!parts.length) return null;
  const list = parts.join(', ');
  return lang === 'en'
    ? `Just to confirm, I understood — ${list}. Is that correct?`
    : `पुष्टि के लिए — मैंने समझा: ${list}। क्या यह सही है?`;
}

export function questionFor(slot, lang = 'hi', { retry = false } = {}) {
  if (!slot) return lang === 'en' ? 'Thank you, I have all the details I need.' : 'धन्यवाद, मुझे सारी जानकारी मिल गई।';
  const base = slot.q[lang === 'en' ? 'en' : 'hi'];
  if (!retry) return base;
  return lang === 'en'
    ? `Sorry, I could not understand that clearly. ${base} (You can also type your answer below.)`
    : `क्षमा करें, मैं ठीक से समझ नहीं पाया। ${base} (आप नीचे टाइप करके भी बता सकते हैं।)`;
}

export function welcomeMessage(lang = 'hi') {
  return lang === 'en'
    ? 'Namaste! I am Setu, your voice assistant for government schemes. I will ask a few simple questions, one at a time. You can speak in Hindi, Hinglish or your local language.'
    : 'नमस्ते! मैं सेतु हूँ, सरकारी योजनाओं के लिए आपका आवाज़ सहायक। मैं एक-एक करके कुछ आसान सवाल पूछूँगा। आप हिंदी, हिंग्लिश या अपनी भाषा में बोल सकते हैं।';
}

/**
 * Process a single conversational turn.
 * @param {{profile:Object, pending:Object, currentSlot:string|null, language:string, turns:Array}} session
 * @param {string} userText
 * @returns {Promise<{reply:string, session:Object, done:boolean, results?:Object}>}
 */
export async function processTurn(session, userText) {
  const lang = session.language === 'en' ? 'en' : 'hi';
  const profile = { ...(session.profile || {}) };
  let pending = { ...(session.pending || {}) };
  const turns = [...(session.turns || []), { role: 'user', text: userText }];
  const trimmed = (userText || '').trim();

  const pushAssistant = (text, slot = null) => {
    turns.push({ role: 'assistant', text, slot });
    return text;
  };

  // ---- 0. Empty / unclear input ----
  if (!trimmed) {
    const slot = SLOT_BY_KEY[session.currentSlot] || getNextSlot(profile);
    const reply = questionFor(slot, lang, { retry: true });
    pushAssistant(reply, slot?.key || null);
    return { reply, session: { ...session, turns }, done: false };
  }

  // ---- 1. Awaiting confirmation ----
  if (Object.keys(pending).length > 0) {
    const yesNo = parseBoolean(trimmed);
    // A bare "haan"/"nahi" is a confirmation/rejection, not new data. Only
    // treat the utterance as a correction when real content remains after
    // removing the yes/no words.
    const YESNO_WORDS = new Set([...YES, ...NO].flatMap((s) => s.split(' ')));
    const remainingTokens = trimmed
      .toLowerCase()
      .replace(/[^\w\s\u0900-\u097F]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .filter((tok) => !YESNO_WORDS.has(tok));
    const isPureYesNo = yesNo !== null && remainingTokens.length === 0;

    let correction = {};
    if (!isPureYesNo) {
      const rawCorrection = extractWithRules(trimmed, session.currentSlot);
      // Drop "corrections" identical to what is already pending.
      for (const [k, v] of Object.entries(rawCorrection)) {
        if (pending[k] !== v) correction[k] = v;
      }
    }
    const hasCorrection = Object.keys(correction).length > 0;

    if (!hasCorrection && yesNo === true) {
      Object.assign(profile, pending);
      pending = {};
      const next = getNextSlot(profile);
      if (!next) return finalize({ ...session, profile, pending, turns }, lang);
      const reply = questionFor(next, lang);
      pushAssistant(reply, next.key);
      return { reply, session: { ...session, profile, pending, turns, currentSlot: next.key }, done: false };
    }
    if (!hasCorrection && yesNo === false) {
      const wasSlot = session.currentSlot;
      pending = {};
      const slot = SLOT_BY_KEY[wasSlot] || getNextSlot(profile);
      const reply = lang === 'en'
        ? `No problem. ${questionFor(slot, lang)}`
        : `कोई बात नहीं। ${questionFor(slot, lang)}`;
      pushAssistant(reply, slot?.key || null);
      return { reply, session: { ...session, profile, pending, turns, currentSlot: slot?.key || null }, done: false };
    }
    if (hasCorrection) {
      pending = { ...pending, ...correction };
      const reply = confirmationPrompt(pending, lang);
      pushAssistant(reply, session.currentSlot);
      return { reply, session: { ...session, pending, turns }, done: false };
    }
    // Neither a clear yes/no nor a correction - ask again.
    const slot = SLOT_BY_KEY[session.currentSlot] || getNextSlot(profile);
    const reply = questionFor(slot, lang, { retry: true });
    pushAssistant(reply, slot?.key || null);
    return { reply, session: { ...session, pending, turns, currentSlot: slot?.key || null }, done: false };
  }

  // ---- 2. Normal extraction ----
  let extracted = extractWithRules(trimmed, session.currentSlot);
  if (Object.keys(extracted).length === 0 && isAiEnabled()) {
    extracted = await extractWithLLM(trimmed, { currentSlot: session.currentSlot, profile });
  } else if (isAiEnabled() && Object.keys(extracted).length < 2) {
    const llm = await extractWithLLM(trimmed, { currentSlot: session.currentSlot, profile });
    extracted = { ...llm, ...extracted };
  }

  // Only keep values that are new or changed.
  const changed = {};
  for (const [k, v] of Object.entries(extracted)) {
    if (v == null) continue;
    if (profile[k] === v) continue;
    changed[k] = v;
  }

  if (Object.keys(changed).length === 0) {
    const slot = SLOT_BY_KEY[session.currentSlot] || getNextSlot(profile);
    const reply = questionFor(slot, lang, { retry: true });
    pushAssistant(reply, slot?.key || null);
    return { reply, session: { ...session, turns, currentSlot: slot?.key || null }, done: false };
  }

  // Save directly and move to the next question. (Confirmation step removed
  // per request — answers are committed as understood.)
  Object.assign(profile, changed);
  pending = {};
  const next = getNextSlot(profile);
  if (!next) return finalize({ ...session, profile, pending, turns }, lang);
  const reply = questionFor(next, lang);
  pushAssistant(reply, next.key);
  return { reply, session: { ...session, profile, pending, turns, currentSlot: next.key }, done: false };
}

function finalize(session, lang) {
  const { profile } = session;
  const result = recommendSchemes(profile);
  const checklist = buildDocumentChecklist(result.recommendations, lang);
  const count = result.eligibleCount;
  const reply = lang === 'en'
    ? `Thank you! Based on your details, I found ${count} scheme${count === 1 ? '' : 's'} you may be eligible for. I am opening your personalised dashboard with benefits, documents and application steps.`
    : `धन्यवाद! आपकी जानकारी के आधार पर मुझे ${count} योजनाएँ मिली हैं जिनके लिए आप पात्र हो सकते हैं। मैं आपका व्यक्तिगत डैशबोर्ड खोल रहा हूँ जिसमें लाभ, दस्तावेज़ और आवेदन के चरण हैं।`;
  const turns = [...session.turns, { role: 'assistant', text: reply, slot: '__done__' }];
  return {
    reply,
    session: { ...session, profile, pending: {}, turns, completed: true },
    done: true,
    results: { ...result, checklist },
  };
}

/** Build the opening turn of a session. */
export function startConversation(lang = 'hi') {
  const l = lang === 'en' ? 'en' : 'hi';
  const welcome = welcomeMessage(l);
  const first = getNextSlot({});
  const question = questionFor(first, l);
  return {
    reply: `${welcome}\n\n${question}`,
    session: {
      language: l,
      profile: {},
      pending: {},
      currentSlot: first.key,
      completed: false,
      turns: [
        { role: 'assistant', text: welcome },
        { role: 'assistant', text: question, slot: first.key },
      ],
    },
  };
}
