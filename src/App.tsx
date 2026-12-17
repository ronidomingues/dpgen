import { useCallback, useState } from 'react'
import { I18nProvider, useI18n } from './i18n/I18nProvider'
import { Footer, Hero, TopBar } from './components/sections/Chrome'
import { AboutDialog, useAbout } from './components/sections/About'
import {
  describeStrength,
  StrengthDialog,
  StrengthToast,
  useStrength,
  type GeneratedInfo,
} from './components/sections/Strength'
import { InstallBanner } from './components/sections/InstallBanner'
import { GeneratorCard } from './components/generator/GeneratorCard'
import { DEFAULT_POLICY, type Policy } from './crypto/spec'

function Page() {
  const { t } = useI18n()
  const about = useAbout()
  const strength = useStrength()
  // Formato escolhido no gerador (alimenta a janela "Força") e aviso após gerar.
  const [policy, setPolicy] = useState<Policy>(DEFAULT_POLICY)
  const [toast, setToast] = useState<GeneratedInfo | null>(null)
  // Vindo do aviso, a janela "Força" mostra o formato COM QUE a senha foi gerada (não o atual).
  const [detailPolicy, setDetailPolicy] = useState<Policy | null>(null)

  const onGenerated = useCallback((used: Policy) => {
    const info = describeStrength(used)
    if (info) setToast({ ...info, key: Date.now() })
  }, [])
  const closeToast = useCallback(() => setToast(null), [])

  return (
    <>
      <a
        href="#gerador"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:shadow-lift"
      >
        {t.topbar.skip}
      </a>

      <TopBar
        onOpenAbout={about.show}
        onOpenStrength={() => {
          setDetailPolicy(null)
          strength.show()
        }}
      />

      <div className="mx-auto w-full max-w-5xl px-4">
        <main>
          <InstallBanner />
          <Hero />
          <GeneratorCard onPolicyChange={setPolicy} onGenerated={onGenerated} onCleared={closeToast} />
        </main>
        <Footer />
      </div>

      <StrengthToast
        info={toast}
        onClose={closeToast}
        onDetails={() => {
          setDetailPolicy(toast?.policy ?? null)
          closeToast()
          strength.show()
        }}
      />
      <AboutDialog open={about.open} onClose={about.hide} />
      <StrengthDialog open={strength.open} onClose={strength.hide} policy={detailPolicy ?? policy} />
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
