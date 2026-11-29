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

  // The active page is underlined on the header's own hairline.
  const link = ({ isActive }: { isActive: boolean }) =>
    `-mb-px border-b-2 py-3.5 text-sm transition-colors ${isActive ? 'border-fg font-medium text-fg' : 'border-transparent text-muted hover:text-fg'}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <NavLink
            to="/"
            className="mr-auto flex items-center gap-2 py-3.5 text-[0.95rem] font-semibold tracking-tight"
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
            className="order-last flex w-full gap-6 sm:order-none sm:w-auto"
          >
            <NavLink to="/" end className={link}>
              {t('nav.energy')}
            </NavLink>
            <NavLink to="/reservations" className={link}>
              {t('nav.reservations')}
            </NavLink>
          </nav>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLanguage(other)}
              aria-label={t('language.label')}
              className="rounded-md px-2 py-1.5 text-xs font-medium tracking-wide text-muted hover:bg-surface-2 hover:text-fg"
            >
              {other.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => setTheme(NEXT_THEME[theme])}
              aria-label={`${t('theme.change')}: ${t(`theme.${theme}`)}`}
              title={t(`theme.${theme}`)}
              className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
            >
              <ThemeIcon size={16} aria-hidden />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-1 px-4 py-5 text-xs text-muted sm:px-6">
          <span>{t('app.source')}</span>
          <a href={API_DOCS} className="underline-offset-4 hover:text-fg hover:underline">
            {t('app.apiDocs')}
          </a>
        </div>
      </footer>
      <Toaster position="top-center" theme={dark ? 'dark' : 'light'} richColors closeButton />
    </div>
  );
}
