import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Mic, BadgeCheck, CheckCircle2, AlertTriangle, Info, FileText, ListChecks,
  ExternalLink, ShieldCheck, Loader2, Sparkles, HandCoins, ChevronDown,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import api from '../lib/api.js';
import { pickLang, pickList } from '../lib/localize.js';

const PROFILE_FIELDS = {
  state: { hi: 'राज्य', en: 'State' },
  residency: { hi: 'निवास', en: 'Residence', values: { rural: { hi: 'गाँव', en: 'Village' }, urban: { hi: 'शहर', en: 'City' } } },
  age: { hi: 'उम्र', en: 'Age', suffix: { hi: 'वर्ष', en: 'years' } },
  gender: { hi: 'लिंग', en: 'Gender', values: { female: { hi: 'महिला', en: 'Female' }, male: { hi: 'पुरुष', en: 'Male' }, other: { hi: 'अन्य', en: 'Other' } } },
  maritalStatus: {
    hi: 'वैवाहिक स्थिति', en: 'Marital status',
    values: {
      married: { hi: 'विवाहित', en: 'Married' }, widowed: { hi: 'विधवा/विधुर', en: 'Widowed' },
      single: { hi: 'अविवाहित', en: 'Unmarried' }, divorced: { hi: 'तलाकशुदा', en: 'Divorced' },
      separated: { hi: 'अलग', en: 'Separated' },
    },
  },
  occupation: {
    hi: 'काम', en: 'Occupation',
    values: {
      farmer: { hi: 'खेती', en: 'Farming' }, labourer: { hi: 'मज़दूरी', en: 'Labour' },
      daily_wage: { hi: 'दिहाड़ी', en: 'Daily wage' }, student: { hi: 'पढ़ाई', en: 'Student' },
      unemployed: { hi: 'बेरोज़गार', en: 'Unemployed' }, homemaker: { hi: 'घर का काम', en: 'Homemaker' },
      domestic_worker: { hi: 'घरेलू काम', en: 'Domestic work' }, artisan: { hi: 'कारीगरी', en: 'Artisan' },
      vendor: { hi: 'रेहड़ी-पटरी', en: 'Vendor' }, other: { hi: 'अन्य', en: 'Other' },
    },
  },
  landHoldingAcres: { hi: 'ज़मीन', en: 'Land', suffix: { hi: 'एकड़', en: 'acres' } },
  annualIncome: { hi: 'वार्षिक आय', en: 'Annual income', money: true },
  bpl: { hi: 'बीपीएल/राशन कार्ड', en: 'BPL / ration card', values: { true: { hi: 'हाँ', en: 'Yes' }, false: { hi: 'नहीं', en: 'No' } } },
  socialCategory: {
    hi: 'वर्ग', en: 'Category',
    values: {
      general: { hi: 'सामान्य', en: 'General' }, obc: { hi: 'ओबीसी', en: 'OBC' }, sc: { hi: 'एससी', en: 'SC' },
      st: { hi: 'एसटी', en: 'ST' }, minority: { hi: 'अल्पसंख्यक', en: 'Minority' }, ews: { hi: 'ईडब्ल्यूएस', en: 'EWS' },
    },
  },
  hasBankAccount: { hi: 'बैंक खाता', en: 'Bank account', values: { true: { hi: 'हाँ', en: 'Yes' }, false: { hi: 'नहीं', en: 'No' } } },
  hasDaughterUnder10: { hi: '10 से छोटी बेटी', en: 'Daughter under 10', values: { true: { hi: 'हाँ', en: 'Yes' }, false: { hi: 'नहीं', en: 'No' } } },
};

function formatValue(key, value, lang) {
  const def = PROFILE_FIELDS[key];
  if (!def) return String(value);
  const l = lang === 'en' ? 'en' : 'hi';
  if (def.money) return `₹${Number(value).toLocaleString('en-IN')}`;
  if (def.values) {
    const v = typeof value === 'boolean' ? String(value) : value;
    return def.values[v] ? def.values[v][l] : String(value);
  }
  if (def.suffix) return `${value} ${def.suffix[l]}`;
  return String(value);
}

export default function Dashboard() {
  const { t, lang } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const sessionId = useMemo(
    () => location.state?.sessionId || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('ys-session') : null),
    [location.state]
  );

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(sessionId));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sessionId) { setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    api.getSession(sessionId)
      .then((res) => { if (!cancelled) setData(res); })
      .catch((err) => { if (!cancelled) setError(err.message || 'Could not load your dashboard.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [sessionId]);

  if (!sessionId) {
    return (
      <Empty
        icon={Mic}
        title={t('dash.none')}
        body={lang === 'en' ? 'Start a conversation to discover the schemes you qualify for.' : 'जिन योजनाओं के आप पात्र हैं, उन्हें खोजने के लिए बातचीत शुरू करें।'}
        action={<button className="btn-primary px-7 py-3.5" onClick={() => navigate('/assistant')}><Mic className="h-5 w-5" aria-hidden="true" />{t('hero.cta')}</button>}
      />
    );
  }

  if (loading) {
    return (
      <div className="section flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-ink-600">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          {t('assistant.processing')}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Empty icon={AlertTriangle} title={t('dash.none')} body={error}
        action={<button className="btn-ghost px-6 py-3" onClick={() => navigate('/assistant')}>{t('dash.backToChat')}</button>} />
    );
  }

  const profile = data?.session?.profile || {};
  const results = data?.results;
  const recommendations = results?.recommendations || [];
  const checklist = results?.checklist || [];
  const completed = data?.session?.completed;
  const profileEntries = Object.entries(profile).filter(([k, v]) => PROFILE_FIELDS[k] && v != null);

  if (!completed || !results) {
    return (
      <Empty
        icon={Sparkles}
        title={t('dash.none')}
        body={t('dash.noneBody')}
        action={<button className="btn-primary px-7 py-3.5" onClick={() => navigate('/assistant')}><Mic className="h-5 w-5" aria-hidden="true" />{t('dash.backToChat')}</button>}
      />
    );
  }

  if (recommendations.length === 0) {
    return (
      <Empty icon={Info} title={t('dash.none')} body={t('dash.noneBody')}
        action={<button className="btn-ghost px-6 py-3" onClick={() => navigate('/assistant')}>{t('dash.backToChat')}</button>} />
    );
  }

  return (
    <section className="section py-8 lg:py-12">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button type="button" onClick={() => navigate('/assistant')} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-saffron-600 hover:text-saffron">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('dash.backToChat')}
          </button>
          <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">{t('dash.title')}</h1>
          <p className="mt-2 text-ink-600">{t('dash.subtitle')}</p>
        </div>
        <span className="chip bg-leaf-50 text-leaf-700">
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
          {results.eligibleCount} {lang === 'en' ? 'matched' : 'मिलीं'}
        </span>
      </div>

      {/* Profile summary */}
      {profileEntries.length > 0 && (
        <div className="card mt-6 p-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-leaf" aria-hidden="true" />
            {t('dash.profile')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {profileEntries.map(([key, value]) => (
              <span key={key} className="chip border border-cream-300 bg-cream-50 text-ink-600">
                <span className="font-semibold text-ink">{PROFILE_FIELDS[key][lang === 'en' ? 'en' : 'hi']}:</span>
                {formatValue(key, value, lang)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.55fr_1fr]">
        {/* Scheme cards */}
        <div className="space-y-6">
          {recommendations.map((rec) => (
            <SchemeCard key={rec.scheme.id} rec={rec} lang={lang} t={t} />
          ))}
        </div>

        {/* Document checklist */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <p className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
              <ListChecks className="h-5 w-5 text-saffron-600" aria-hidden="true" />
              {t('dash.checklist')}
            </p>
            <p className="mt-1 text-sm text-ink-600">
              {lang === 'en' ? 'Keep these documents ready for your applications.' : 'आवेदन हेतु ये दस्तावेज़ तैयार रखें।'}
            </p>
            <ul className="mt-4 space-y-3">
              {checklist.map((doc, i) => (
                <li key={i} className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-4 w-4 flex-shrink-0 text-leaf" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium text-ink">{pickLang(doc, lang)}</p>
                    <p className="text-xs text-ink-200">
                      {lang === 'en' ? 'For: ' : 'हेतु: '}{doc.schemes.join(', ')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-cream-300 bg-saffron-50 p-5 text-sm leading-relaxed text-saffron-600">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
              {t('footer.disclaimer')}
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

function SchemeCard({ rec, lang, t }) {
  const s = rec.scheme;
  const [open, setOpen] = useState(false);
  const eligible = rec.status === 'eligible';
  const likely = rec.status === 'likely';

  return (
    <article className="card overflow-hidden">
      <div className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="chip bg-cream-100 text-ink-600">{pickLang(s.categoryLabel, lang)}</span>
            <h2 className="mt-3 font-display text-xl font-bold leading-snug text-ink">{pickLang(s.name, lang)}</h2>
            <p className="mt-1 text-sm text-ink-600">{pickLang(s.department, lang)}</p>
          </div>
          <span className={`chip flex-shrink-0 ${eligible ? 'bg-leaf-50 text-leaf-700' : likely ? 'bg-saffron-50 text-saffron-600' : 'bg-cream-100 text-ink-200'}`}>
            {eligible ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Info className="h-4 w-4" aria-hidden="true" />}
            {eligible ? (lang === 'en' ? 'Eligible' : 'पात्र') : likely ? (lang === 'en' ? 'Likely' : 'संभावित') : (lang === 'en' ? 'Check' : 'जाँचें')}
            <span className="opacity-70">· {rec.confidence}% {t('dash.confidence')}</span>
          </span>
        </div>

        <p className="mt-4 rounded-2xl bg-cream-50 p-4 text-sm leading-relaxed text-ink">{pickLang(s.benefitSummary, lang)}</p>

        {/* Why you may qualify */}
        {rec.matched.length > 0 && (
          <div className="mt-5">
            <p className="text-sm font-semibold text-ink">{t('dash.why')}</p>
            <ul className="mt-2.5 space-y-2">
              {rec.matched.map((m, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-ink-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-leaf" aria-hidden="true" />
                  {pickLang(m, lang)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Details we should confirm */}
        {rec.unknown.length > 0 && (
          <div className="mt-4 rounded-2xl border border-saffron-100 bg-saffron-50/60 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-saffron-600">
              <Info className="h-4 w-4" aria-hidden="true" />
              {lang === 'en' ? 'Please confirm' : 'कृपया पुष्टि करें'}
            </p>
            <ul className="mt-2 space-y-1.5">
              {rec.unknown.map((u, i) => (
                <li key={i} className="text-sm text-saffron-600">{pickLang(u, lang)}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-saffron-600"
        >
          {open ? t('dash.close') : t('dash.open')}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div className="animate-float-up border-t border-cream-300 bg-cream-50/60 px-6 py-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <Detail icon={HandCoins} title={t('dash.benefits')} items={pickList(s.benefits, lang)} />
            <Detail icon={BadgeCheck} title={t('dash.eligibility')} items={pickList(s.eligibilityText, lang)} />
            <Detail icon={FileText} title={t('dash.documents')} items={pickList(s.documents, lang)} />
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <ListChecks className="h-4 w-4 text-saffron-600" aria-hidden="true" />
                {t('dash.steps')}
              </p>
              <ol className="mt-3 space-y-3">
                {pickList(s.applySteps, lang).map((step, i) => (
                  <li key={i} className="flex gap-3 text-sm text-ink-600">
                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <a href={s.officialLink} target="_blank" rel="noopener noreferrer" className="btn-navy mt-6">
            {t('dash.apply')}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      )}
    </article>
  );
}

function Detail({ icon: Icon, title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon className="h-4 w-4 text-saffron-600" aria-hidden="true" />
        {title}
      </p>
      <ul className="mt-3 space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-ink-600">
            <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-leaf" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Empty({ icon: Icon, title, body, action }) {
  return (
    <div className="section flex min-h-[60vh] items-center justify-center py-12">
      <div className="card w-full max-w-lg p-10 text-center">
        <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-cream-100 text-ink">
          <Icon className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold text-ink">{title}</h1>
        <p className="mt-3 text-ink-600">{body}</p>
        {action && <div className="mt-6 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}
