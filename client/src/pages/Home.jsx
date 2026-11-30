import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic, ArrowRight, Sparkles, Search, FileText, Sprout, HeartPulse, HandCoins, GraduationCap,
  Home as HomeIcon, HardHat, Baby, PiggyBank, ExternalLink, CheckCircle2, ShieldCheck,
  Users, ChevronDown, MessageCircle, BadgeCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import LanguageSelect from '../components/LanguageSelect.jsx';
import api from '../lib/api.js';
import { pickLang } from '../lib/localize.js';
import { LANGUAGES } from '../i18n/index.js';

const STEP_ICONS = [Mic, Search, FileText];

const CATEGORY_ICONS = {
  agriculture: Sprout,
  health: HeartPulse,
  pension: HandCoins,
  education: GraduationCap,
  housing: HomeIcon,
  employment: HardHat,
  women_child: Baby,
  savings: PiggyBank,
};

export default function Home() {
  const { t, lang, setLang } = useApp();
  const navigate = useNavigate();
  const [featured, setFeatured] = useState([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    api.featuredSchemes()
      .then((r) => setFeatured(r.featured || []))
      .catch(() => setLoadError(true));
  }, []);

  const steps = [
    { icon: STEP_ICONS[0], title: t('how.step1.title'), body: t('how.step1.body'), tone: 'saffron' },
    { icon: STEP_ICONS[1], title: t('how.step2.title'), body: t('how.step2.body'), tone: 'leaf' },
    { icon: STEP_ICONS[2], title: t('how.step3.title'), body: t('how.step3.body'), tone: 'ink' },
  ];

  const who = [
    { icon: Users, key: 'about.who1' },
    { icon: Sprout, key: 'about.who2' },
    { icon: HardHat, key: 'about.who3' },
    { icon: GraduationCap, key: 'about.who4' },
  ];

  const faqs = [
    { q: 'help.q1', a: 'help.a1' },
    { q: 'help.q2', a: 'help.a2' },
    { q: 'help.q3', a: 'help.a3' },
    { q: 'help.q4', a: 'help.a4' },
  ];

  const toneClass = {
    saffron: 'bg-saffron-50 text-saffron-600',
    leaf: 'bg-leaf-50 text-leaf-700',
    ink: 'bg-ink-50 text-ink',
  };

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-saffron-100/60 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-20 top-40 h-72 w-72 rounded-full bg-leaf-100/50 blur-3xl" aria-hidden="true" />

        <div className="section relative grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <div className="animate-float-up">
            <span className="chip bg-white text-ink-600 border border-cream-300 shadow-soft">
              <Sparkles className="h-3.5 w-3.5 text-saffron-600" aria-hidden="true" />
              {t('hero.badge')}
            </span>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              {t('hero.title')}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">{t('hero.subtitle')}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" className="btn-primary px-7 py-3.5 text-base" onClick={() => navigate('/assistant')}>
                <Mic className="h-5 w-5" aria-hidden="true" />
                {t('hero.cta')}
              </button>
              <a href="#how" className="btn-ghost px-6 py-3.5 text-base">
                {t('hero.secondary')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <span className="text-sm font-medium text-ink-600">{t('nav.start')}:</span>
              <LanguageSelect value={lang} onChange={setLang} align="left" />
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-ink-600">
              {['hero.trust1', 'hero.trust2', 'hero.trust3'].map((k) => (
                <li key={k} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-leaf" aria-hidden="true" />
                  {t(k)}
                </li>
              ))}
            </ul>
          </div>

          {/* Visual */}
          <div className="relative animate-float-up">
            <div className="card relative overflow-hidden p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <span className="chip bg-ink-50 text-ink">
                  <BadgeCheck className="h-4 w-4 text-leaf" aria-hidden="true" />
                  YojnaSetu
                </span>
                <span className="chip bg-leaf-50 text-leaf-700">
                  <span className="h-2 w-2 rounded-full bg-leaf animate-pulse" aria-hidden="true" />
                  {t('assistant.listening')}
                </span>
              </div>

              <div className="mt-6 space-y-3.5">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm text-white">
                  {lang === 'en' ? '"I am a 58 year old widow living in Rajasthan."' : '"मैं 58 साल की विधवा हूँ और राजस्थान में रहती हूँ।"'}
                </div>
                <div className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-cream-100 px-4 py-2.5 text-sm text-ink">
                  {lang === 'en'
                    ? 'Understood. Do you have a bank account in your name?'
                    : 'समझ गया। क्या आपके नाम पर बैंक खाता है?'}
                </div>
                <div className="flex items-end gap-1.5 pl-1 pt-1" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <span
                      key={i}
                      className="w-1.5 rounded-full bg-saffron/70 animate-sound-wave"
                      style={{ height: `${12 + (i % 4) * 9}px`, animationDelay: `${i * 0.09}s` }}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-center">
                <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-saffron text-white shadow-soft">
                  <span className="absolute inset-0 rounded-full bg-saffron/40 animate-pulse-ring" aria-hidden="true" />
                  <Mic className="h-8 w-8" aria-hidden="true" />
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                { v: '12', l: t('hero.stat1') },
                { v: String(LANGUAGES.length), l: t('hero.stat2') },
                { v: <CheckCircle2 className="mx-auto h-6 w-6 text-leaf" aria-hidden="true" />, l: t('hero.stat3') },
              ].map((s, i) => (
                <div key={i} className="card px-3 py-4 text-center">
                  <p className="font-display text-2xl font-bold text-ink">{s.v}</p>
                  <p className="mt-1 text-xs leading-tight text-ink-600">{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- How it works */}
      <section id="how" className="section scroll-mt-24 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold text-ink sm:text-4xl">{t('how.title')}</h2>
          <p className="mt-3 text-lg text-ink-600">{t('how.subtitle')}</p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.title} className="card relative p-7">
              <span className="absolute right-6 top-6 font-display text-4xl font-bold text-cream-300">{i + 1}</span>
              <span className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl ${toneClass[s.tone]}`}>
                <s.icon className="h-7 w-7" aria-hidden="true" />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold text-ink">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-600">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------- Featured schemes */}
      <section id="schemes" className="scroll-mt-24 bg-white py-16">
        <div className="section">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-bold text-ink sm:text-4xl">{t('featured.title')}</h2>
            <p className="mt-3 text-lg text-ink-600">{t('featured.subtitle')}</p>
          </div>

          {loadError && (
            <p className="mt-8 text-center text-ink-600">
              {lang === 'en' ? 'Could not load schemes right now. Please try again shortly.' : 'अभी योजनाएँ लोड नहीं हो सकीं। कृपया थोड़ी देर बाद प्रयास करें।'}
            </p>
          )}

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((s) => {
              const Icon = CATEGORY_ICONS[s.category] || BadgeCheck;
              return (
                <article key={s.id} className="card flex flex-col p-6 transition hover:-translate-y-0.5 hover:shadow-card">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cream-100 text-ink">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold leading-snug text-ink">{pickLang(s.name, lang)}</h3>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wide text-saffron-600">{pickLang(s.categoryLabel, lang)}</p>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-600">{pickLang(s.benefitSummary, lang)}</p>
                  <div className="mt-4 border-t border-cream-300 pt-4">
                    <p className="text-xs text-ink-200">{t('featured.department')}</p>
                    <p className="text-sm font-medium text-ink-600">{pickLang(s.department, lang)}</p>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <a href={s.officialLink} target="_blank" rel="noopener noreferrer" className="btn-ghost px-4 py-2 text-sm">
                      {t('featured.official')}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <Link to="/assistant" className="text-sm font-semibold text-saffron-600 hover:text-saffron">
                      {t('nav.start')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- About */}
      <section id="about" className="section scroll-mt-24 py-16">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="chip bg-leaf-50 text-leaf-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {t('about.who')}
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold text-ink sm:text-4xl">{t('about.title')}</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-600">{t('about.body')}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {who.map((w) => (
              <div key={w.key} className="card flex items-center gap-4 p-5">
                <span className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-saffron-50 text-saffron-600">
                  <w.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="font-medium text-ink">{t(w.key)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- Help */}
      <section id="help" className="scroll-mt-24 bg-white py-16">
        <div className="section grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <span className="chip bg-ink-50 text-ink">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              FAQ
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold text-ink sm:text-4xl">{t('help.title')}</h2>
          </div>
          <div className="divide-y divide-cream-300 overflow-hidden rounded-2xl border border-cream-300 bg-cream-50">
            {faqs.map((f) => (
              <details key={f.q} className="group px-5 py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {t(f.q)}
                  <ChevronDown className="h-5 w-5 flex-shrink-0 text-saffron-600 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pb-4 text-sm leading-relaxed text-ink-600">{t(f.a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Privacy */}
      <section id="privacy" className="section scroll-mt-24 py-16">
        <div className="card grid gap-6 p-8 lg:grid-cols-[auto_1fr] lg:items-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-700">
            <ShieldCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">{t('privacy.title')}</h2>
            <p className="mt-2 leading-relaxed text-ink-600">{t('privacy.body')}</p>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- CTA band */}
      <section className="section py-16">
        <div className="card flex flex-col items-center gap-5 p-10 text-center">
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-saffron text-white shadow-soft">
            <Mic className="h-8 w-8" aria-hidden="true" />
          </span>
          <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">{t('hero.title')}</h2>
          <p className="max-w-xl text-ink-600">{t('hero.subtitle')}</p>
          <button type="button" className="btn-primary px-8 py-3.5 text-base" onClick={() => navigate('/assistant')}>
            <Mic className="h-5 w-5" aria-hidden="true" />
            {t('hero.cta')}
          </button>
        </div>
      </section>
    </>
  );
}
