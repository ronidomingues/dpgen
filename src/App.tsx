import { I18nProvider, useI18n } from './i18n/I18nProvider'
import { Footer, Hero, TopBar } from './components/sections/Chrome'
import { AboutDialog, useAbout } from './components/sections/About'
import { InstallBanner } from './components/sections/InstallBanner'
import { GeneratorCard } from './components/generator/GeneratorCard'

function Page() {
  const { t } = useI18n()
  const about = useAbout()
  return (
    <>
      <a
        href="#gerador"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:shadow-lift"
      >
        {t.topbar.skip}
      </a>

      <TopBar onOpenAbout={about.show} />

      <div className="mx-auto w-full max-w-5xl px-4">
        <main>
          <InstallBanner />
          <Hero />
          <GeneratorCard />
        </main>
        <Footer />
      </div>

      <AboutDialog open={about.open} onClose={about.hide} />
    </>
  )
}

export function App() {
  return (
    <I18nProvider>
      <Page />
    </I18nProvider>
  )
}
