import { useI18n } from '../../i18n/I18nProvider'
import { useTheme } from '../../hooks/useTheme'
import { LICENSE_URL, REPO_URL, SPEC_URL } from '../../config'
import { IconButton, cx } from '../ui/primitives'
import { BrandMark, GithubIcon, InfoIcon, MoonIcon, SunIcon } from '../ui/icons'

export function TopBar({ onOpenAbout }: { onOpenAbout: () => void }) {
  const { t, locale, toggleLocale } = useI18n()
  const { theme, toggleTheme } = useTheme()

  return (
    // Fundo quase opaco por padrão; só afina onde backdrop-filter existe de
    // fato, senão o conteúdo da página atravessa a barra.
    <header className="sticky top-0 z-30 border-b border-border bg-bg/95 supports-[backdrop-filter]:bg-bg/75 supports-[backdrop-filter]:backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4">
        <a href="#gerador" className="mr-auto flex min-w-0 items-center gap-2.5">
          {/* Símbolo da marca: Λ sobre ▬▮ (prompt ativo). O cursor violeta pisca. */}
          <BrandMark className="size-9 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate font-mono text-base font-extrabold tracking-tight text-fg">
              dpgen<span className="cursor-blink ml-0.5 inline-block h-[0.9em] w-[0.5em] translate-y-[0.12em] rounded-[1px] bg-accent-2" aria-hidden="true" />
            </span>
            <span className="hidden truncate text-xs text-fg-subtle sm:block">
              {t.brand.tagline}
            </span>
          </span>
        </a>

        <button
          type="button"
          onClick={onOpenAbout}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-fg-muted transition hover:bg-surface-2 hover:text-fg"
        >
          <InfoIcon className="size-5" />
          <span className="hidden sm:inline">{t.about.open}</span>
          <span className="sr-only sm:hidden">{t.about.open}</span>
        </button>

        <button
          type="button"
          onClick={toggleLocale}
          aria-label={t.topbar.lang}
          title={t.topbar.lang}
          className="h-11 rounded-xl px-3 font-mono text-xs font-semibold text-fg-muted uppercase transition hover:bg-surface-2 hover:text-fg"
        >
          {locale === 'pt' ? 'PT' : 'EN'}
        </button>

        <IconButton label={t.topbar.theme} onClick={toggleTheme}>
          {theme === 'dark' ? <SunIcon className="size-5" /> : <MoonIcon className="size-5" />}
        </IconButton>

        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={t.topbar.source}
          title={t.topbar.source}
          className="inline-flex size-11 items-center justify-center rounded-xl text-fg-muted transition hover:bg-surface-2 hover:text-fg"
        >
          <GithubIcon className="size-5" />
        </a>
      </div>
    </header>
  )
}

export function Hero() {
  const { t } = useI18n()
  return (
    <section className="pt-8 pb-5 sm:pt-12 sm:pb-6">
      <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-balance text-fg sm:text-3xl">
        {t.hero.title}
      </h1>
      <p className="mt-2 max-w-xl text-sm text-pretty text-fg-muted sm:text-base">
        {t.hero.subtitle}
      </p>
    </section>
  )
}

export function Footer({ onOpenAbout }: { onOpenAbout: () => void }) {
  const { t } = useI18n()
  const { theme } = useTheme()
  const links = [
    { href: SPEC_URL, label: t.footer.spec },
    { href: REPO_URL, label: t.footer.code },
    { href: LICENSE_URL, label: t.footer.license },
  ]
  const linkClass = cx(
    'text-sm text-fg-muted underline decoration-border underline-offset-4',
    'transition hover:text-fg hover:decoration-accent-fg',
  )
  // Logo oficial, sem recolorir: versão para fundo escuro ou claro conforme o tema.
  const logo = `${import.meta.env.BASE_URL}brand/andradasdev-fundo-${theme === 'dark' ? 'escuro' : 'claro'}.svg`

  return (
    <footer className="mt-12 flex flex-col gap-5 border-t border-border py-8">
      <img
        src={logo}
        alt="Andrada's Dev"
        width={868}
        height={260}
        className="h-12 w-auto self-start"
      />
      <nav className="flex flex-wrap gap-x-5 gap-y-2">
        <button type="button" onClick={onOpenAbout} className={linkClass}>
          {t.about.open}
        </button>
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            target="_blank"
            rel="noreferrer noopener"
            className={linkClass}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <div className="flex flex-col gap-1 font-mono text-xs text-fg-subtle">
        <p>
          DPGen · {t.footer.version} {__APP_VERSION__} · dpgen:v1
        </p>
        <p>© 2026 Andrada&apos;s Dev</p>
        <p className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-ok" />
          {t.footer.offline}
        </p>
      </div>
    </footer>
  )
}
