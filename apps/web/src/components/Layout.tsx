import { Laptop, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { Toaster } from 'sonner';
import { setLanguage, type Language } from '../i18n';
import { useTheme, type Theme } from '../lib/theme';

const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON = { system: Laptop, light: Sun, dark: Moon };
const API_DOCS =
  import.meta.env.VITE_API_DOCS_URL ?? 'https://ev-charging-planner-api-beta.vercel.app/docs';

export function Layout() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme, dark } = useTheme();
  const ThemeIcon = THEME_ICON[theme];
  const other: Language = i18n.language === 'pl' ? 'en' : 'pl';

  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-sm px-3 py-1.5 text-sm font-medium transition ${isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg'}`;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3">
          <NavLink
            to="/"
            className="mr-auto flex items-center gap-2 text-[1.05rem] font-bold tracking-[-0.02em]"
          >
            <svg viewBox="0 0 24 24" className="size-5 text-accent" aria-hidden>
              <path
                d="M1 17h6v-5h4V4h4v9h8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinejoin="miter"
              />
            </svg>
            {t('app.name')}
          </NavLink>
          <nav
            aria-label={t('nav.label')}
            className="order-last flex w-full gap-1 sm:order-none sm:w-auto"
          >
            <NavLink to="/" end className={link}>
              {t('nav.energy')}
            </NavLink>
            <NavLink to="/reservations" className={link}>
              {t('nav.reservations')}
            </NavLink>
          </nav>
          <button
            type="button"
            onClick={() => setLanguage(other)}
            aria-label={t('language.label')}
            className="rounded-sm px-2 py-1.5 text-sm font-medium text-muted hover:text-fg"
          >
            {other.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => setTheme(NEXT_THEME[theme])}
            aria-label={`${t('theme.change')}: ${t(`theme.${theme}`)}`}
            title={t(`theme.${theme}`)}
            className="grid size-8 place-items-center rounded-sm text-muted hover:text-fg"
          >
            <ThemeIcon size={18} aria-hidden />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-4 gap-y-1 px-4 pb-8 text-xs text-muted">
        <span>{t('app.source')}</span>
        <a href={API_DOCS} className="underline underline-offset-2 hover:text-fg">
          {t('app.apiDocs')}
        </a>
      </footer>
      <Toaster position="top-center" theme={dark ? 'dark' : 'light'} richColors closeButton />
    </div>
  );
}
