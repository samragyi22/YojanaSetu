import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, Mic } from 'lucide-react';
import Logo from './Logo.jsx';
import LanguageSelect from './LanguageSelect.jsx';
import { useApp } from '../context/AppContext.jsx';

const NAV = [
  { id: 'how', key: 'nav.howItWorks' },
  { id: 'schemes', key: 'nav.schemes' },
  { id: 'about', key: 'nav.about' },
  { id: 'help', key: 'nav.help' },
  { id: 'privacy', key: 'nav.privacy' },
];

export default function Navbar() {
  const { t, lang, setLang } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const jump = (id) => (e) => {
    e.preventDefault();
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-cream-300/80 bg-cream-100/85 backdrop-blur-md">
      <nav className="section flex h-[72px] items-center justify-between gap-4" aria-label="Main">
        <Logo size={38} />

        <div className="hidden items-center gap-7 lg:flex">
          {NAV.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={jump(item.id)}
              className="text-sm font-medium text-ink-600 transition hover:text-saffron-600"
            >
              {t(item.key)}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:block">
            <LanguageSelect value={lang} onChange={setLang} compact />
          </div>
          <button type="button" className="btn-primary hidden text-sm md:inline-flex" onClick={() => navigate('/assistant')}>
            <Mic className="h-4 w-4" aria-hidden="true" />
            {t('nav.start')}
          </button>
          <button
            type="button"
            className="rounded-full border border-ink-100 bg-white/80 p-2 lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-5 w-5 text-ink" /> : <Menu className="h-5 w-5 text-ink" />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-cream-300 bg-cream-100 lg:hidden">
          <div className="section flex flex-col gap-1 py-4">
            {NAV.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={jump(item.id)}
                className="rounded-xl px-3 py-2.5 text-base font-medium text-ink-700 hover:bg-white"
              >
                {t(item.key)}
              </a>
            ))}
            <div className="mt-2 flex items-center justify-between gap-3">
              <LanguageSelect value={lang} onChange={setLang} align="left" />
              <Link to="/assistant" className="btn-primary text-sm">
                <Mic className="h-4 w-4" aria-hidden="true" />
                {t('nav.start')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
