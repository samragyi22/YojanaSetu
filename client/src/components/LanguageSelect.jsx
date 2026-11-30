import { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { LANGUAGES } from '../i18n/index.js';

export default function LanguageSelect({ value, onChange, compact = false, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = LANGUAGES.find((l) => l.code === value) || LANGUAGES[0];

  useEffect(() => {
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select language"
        className={`flex items-center gap-2 rounded-full border border-ink-100 bg-white/80 font-medium text-ink transition hover:border-ink-200 hover:bg-white ${
          compact ? 'px-3 py-1.5 text-sm' : 'px-4 py-2 text-sm'
        }`}
      >
        <Globe className="h-4 w-4 text-saffron-600" aria-hidden="true" />
        <span>{current.label}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-ink-200 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <ul
          role="listbox"
          className={`scroll-slim absolute z-50 mt-2 max-h-80 w-56 overflow-y-auto rounded-2xl border border-cream-300 bg-white p-1.5 shadow-card ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={l.code === value}
                onClick={() => { onChange(l.code); setOpen(false); }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                  l.code === value ? 'bg-saffron-50 font-semibold text-ink' : 'hover:bg-cream-100'
                }`}
              >
                <span className="flex flex-col">
                  <span className="font-medium">{l.label}</span>
                  <span className="text-xs text-ink-200">{l.english}</span>
                </span>
                {l.code === value && <Check className="h-4 w-4 text-leaf" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
