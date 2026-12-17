import { useRef } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { useTheme } from '../../hooks/useTheme'
import { useInstall } from '../../hooks/useInstall'
import { LICENSE_URL, REPO_URL, SPEC_URL } from '../../config'
import { ALGO_VERSION } from '../../crypto/spec'
import { BrandMark, DownloadIcon, GaugeIcon, GithubIcon, InfoIcon, MenuIcon, MoonIcon, SunIcon } from '../ui/icons'

export function TopBar({
  onOpenAbout,
  onOpenStrength,
}: {
  onOpenAbout: () => void
  onOpenStrength: () => void
}) {
  const { t, locale, toggleLocale } = useI18n()
  const { theme, toggleTheme } = useTheme()
  const install = useInstall()
  const menuRef = useRef<HTMLDetailsElement>(null)
  const closeMenu = () => menuRef.current?.removeAttribute('open')

  return (
    // Fundo quase opaco por padrão; só afina onde backdrop-filter existe de
    // fato, senão o conteúdo da página atravessa a barra.
    <header className="sticky top-0 z-30 border-b border-border bg-bg/95 supports-[backdrop-filter]:bg-bg/75 supports-[backdrop-filter]:backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center gap-0.5 px-3 py-1 sm:gap-2 sm:px-4">
        <a href="#gerador" className="mr-auto flex min-w-0 items-center gap-1.5 min-[360px]:gap-2.5">
          {/* Símbolo da marca: Λ sobre ▬▮ (prompt ativo). O cursor violeta pisca. */}
          <BrandMark aria-hidden="true" className="size-8 shrink-0 min-[360px]:size-9" />
          <span className="min-w-0">
            <span className="block truncate font-mono text-base font-extrabold tracking-tight text-fg">
              dpgen<span className="cursor-blink ml-0.5 inline-block h-[0.9em] w-[0.5em] translate-y-[0.12em] rounded-[1px] bg-accent" aria-hidden="true" />
            </span>
            <span className="hidden truncate text-xs text-fg-subtle lg:block">
              {t.brand.tagline}
            </span>
          </span>
        </a>

        {install.showNavButton && (
          <button
            type="button"
            onClick={() => void install.install()}
            className="hidden h-11 items-center gap-1.5 rounded-xl bg-signature sm:inline-flex px-3 text-sm font-semibold transition hover:shadow-glow"
          >
            <DownloadIcon className="size-5" />
            <span>{t.install.navAction}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenStrength}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-fg-muted transition hover:bg-surface-2 hover:text-fg sm:px-3"
        >
          <GaugeIcon className="size-5" />
          <span className="hidden sm:inline">{t.topbar.strength}</span>
          <span className="sr-only sm:hidden">{t.topbar.strength}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-fg-muted transition hover:bg-surface-2 hover:text-fg sm:px-3"
        >
          <InfoIcon className="size-5" />
          <span className="hidden sm:inline">{t.about.open}</span>
          <span className="sr-only sm:hidden">{t.about.open}</span>
        </button>

        {/* Telas largas: links direto na barra. Estreitas: menu "Mais". */}
        <nav className="hidden items-center lg:flex">
          {[
            { href: SPEC_URL, label: t.topbar.spec },
            { href: LICENSE_URL, label: t.footer.license },
          ].map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-11 items-center rounded-xl px-3 text-sm font-medium whitespace-nowrap text-fg-muted transition hover:bg-surface-2 hover:text-fg"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <details ref={menuRef} className="relative lg:hidden">
          <summary
            aria-label={t.topbar.menu}
            title={t.topbar.menu}
            className="inline-flex size-10 cursor-pointer list-none items-center justify-center sm:size-11 rounded-xl text-fg-muted transition marker:content-none hover:bg-surface-2 hover:text-fg [&::-webkit-details-marker]:hidden"
          >
            <MenuIcon className="size-5" />
          </summary>
          <div className="absolute right-0 z-40 mt-2 flex w-56 flex-col rounded-xl border border-border bg-surface p-1 shadow-lift">
            {/* No celular o convite de instalação mora aqui (a barra já está cheia). */}
            {install.showNavButton && (
              <button
                type="button"
                onClick={() => {
                  closeMenu()
                  void install.install()
                }}
                className="flex items-center gap-2 rounded-lg px-3 py-3 text-left text-sm font-semibold text-fg transition hover:bg-surface-2 sm:hidden"
              >
                <DownloadIcon className="size-4" />
                {t.install.action}
              </button>
            )}
            {[
              { href: SPEC_URL, label: t.topbar.spec },
              { href: REPO_URL, label: t.footer.code },
              { href: LICENSE_URL, label: t.footer.license },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noreferrer noopener"
                onClick={closeMenu}
                className="rounded-lg px-3 py-3 text-sm text-fg-muted transition hover:bg-surface-2 hover:text-fg"
              >
                {link.label}
              </a>
            ))}
          </div>
        </details>

        <button
          type="button"
          onClick={toggleLocale}
          aria-label={t.topbar.lang}
          title={t.topbar.lang}
          className="h-11 rounded-xl px-2 font-mono text-xs font-semibold text-fg-muted uppercase transition hover:bg-surface-2 hover:text-fg sm:px-3"
        >
          {locale === 'pt' ? 'PT' : 'EN'}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={t.topbar.theme}
          title={t.topbar.theme}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-fg-muted transition hover:bg-surface-2 hover:text-fg active:scale-95 sm:size-11"
        >
          {theme === 'dark' ? <SunIcon className="size-5" /> : <MoonIcon className="size-5" />}
        </button>

        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={t.topbar.source}
          title={t.topbar.source}
          className="hidden size-11 items-center justify-center rounded-xl text-fg-muted transition hover:bg-surface-2 hover:text-fg sm:inline-flex"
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
        {t.hero.title} <span className="text-signature">{t.hero.accent}</span>
      </h1>
      <p className="mt-2 max-w-xl text-sm text-pretty text-fg-muted sm:text-base">
        {t.hero.subtitle}
      </p>
    </section>
  )
}

export function Footer() {
  const { t } = useI18n()
  const { theme } = useTheme()
  // Logo oficial, sem recolorir: versão para fundo escuro ou claro conforme o tema.
  const logo = `${import.meta.env.BASE_URL}brand/andradasdev-fundo-${theme === 'dark' ? 'escuro' : 'claro'}.svg`

  return (
    <footer className="mt-10 border-t border-border pt-6 pb-5 sm:pt-8 sm:pb-6">
      {/* Sempre lado a lado: marca à esquerda, dados técnicos à direita, centrados
          na vertical e com o espaço livre no meio. No celular os tamanhos encolhem
          (logo, nome e dados) para os dois blocos caberem na mesma linha. */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-3">
          <img
            src={logo}
            alt="Andrada's Dev"
            width={868}
            height={260}
            // O logo tem ~4 px de margem interna: o recuo alinha a borda dele ao filete da assinatura.
            className="-ml-0.5 h-9 w-auto self-start sm:-ml-1 sm:h-12"
          />
          {/* Assinatura do dono: filete lima de 4 px, nome discreto, cargo em
              mono maiúsculo com espaçamento de 0,12em (manual da marca, seções 5 e 6). */}
          <p className="border-l-4 border-lime pl-2.5 sm:pl-3">
            <span className="block text-xs leading-snug font-semibold text-fg-muted sm:text-sm">
              Ronivaldo D. Andrade
            </span>
            <span className="block font-mono text-[0.625rem] font-medium tracking-[0.12em] text-fg-subtle uppercase">
              {t.footer.role}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-0.5 text-right font-mono text-[0.625rem] leading-snug text-fg-subtle sm:gap-1 sm:text-xs">
          <p>
            DPGen · {t.footer.version} {__APP_VERSION__}
          </p>
          <p>
            {t.footer.algorithm} {ALGO_VERSION}
          </p>
          <p>© 2026 Andrada&apos;s Dev</p>
          <p className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-ok" />
            {t.footer.offline}
          </p>
        </div>
      </div>
    </footer>
  )
}
