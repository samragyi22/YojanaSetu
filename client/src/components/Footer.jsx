import { ShieldCheck } from 'lucide-react';
import Logo from './Logo.jsx';
import { useApp } from '../context/AppContext.jsx';

export default function Footer() {
  const { t } = useApp();
  return (
    <footer className="mt-20 border-t border-cream-300 bg-ink text-cream-100">
      <div className="section grid gap-10 py-14 md:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Logo size={40} withText={false} to={null} />
            <div>
              <p className="font-display text-xl font-bold text-white">YojnaSetu</p>
              <p className="text-xs uppercase tracking-[0.16em] text-saffron-light">Aapki Awaaz, Aapka Haq</p>
            </div>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-100">{t('footer.tagline')}</p>
          <p className="mt-5 flex items-start gap-2 rounded-2xl bg-white/5 p-3.5 text-xs leading-relaxed text-ink-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-leaf-light" aria-hidden="true" />
            {t('footer.disclaimer')}
          </p>
        </div>

        <div>
          <p className="font-semibold text-white">{t('nav.help')}</p>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-100">
            <li><a className="hover:text-white" href="#help">{t('help.q1')}</a></li>
            <li><a className="hover:text-white" href="#privacy">{t('privacy.title')}</a></li>
            <li><a className="hover:text-white" href="#about">{t('about.title')}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5">
        <p className="section text-xs text-ink-100">
          © {new Date().getFullYear()} YojnaSetu · Built for a Digital Bharat · Voice input by Wispr Flow
        </p>
      </div>
    </footer>
  );
}
