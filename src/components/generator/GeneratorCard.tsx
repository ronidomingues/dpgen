import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { useDerivation } from '../../hooks/useDerivation'
import { decodeRecipe, isWeakRecipe, recipeUrl } from '../../crypto/recipe'
import {
  DEFAULT_COST_PROFILE,
  DEFAULT_POLICY,
  MAX_COUNTER,
  MIN_COUNTER,
  PRESETS,
  PRESET_ORDER,
  matchPreset,
  type CostProfileId,
  type DerivationInput,
  type Policy,
  type PresetId,
} from '../../crypto/spec'
import { policyTag } from '../../crypto/salt'
import { clearClipboardNow } from '../../hooks/useClipboard'
import { isShareQuery, serviceFromShare } from '../../share'
import { Button, Chip, Disclosure, Field, IconButton } from '../ui/primitives'
import {
  AlertIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  SlidersIcon,
  TrashIcon,
} from '../ui/icons'
import { FingerprintCheck } from './Fingerprint'
import { AdvancedOptions } from './AdvancedOptions'
import { ResultPanel } from './ResultPanel'

/** Assinatura das entradas — usada só para detectar que o resultado ficou velho. */
function signature(input: DerivationInput): string {
  return [
    input.master,
    input.service,
    input.login,
    input.counter,
    input.cost,
    policyTag(input.policy),
  ].join('\u0000')
}

export function GeneratorCard({
  onPolicyChange,
  onGenerated,
  onCleared,
}: {
  /** O formato escolhido mudou (alimenta a janela "Força"). */
  onPolicyChange?: (policy: Policy) => void
  /** Uma senha acabou de ser gerada com este formato (dispara o aviso de força). */
  onGenerated?: (policy: Policy) => void
  /** "Limpar tudo": o aviso de força também deve sumir. */
  onCleared?: () => void
}) {
  const { t, locale } = useI18n()
  const { status, result, error, derive, fingerprint, reset } = useDerivation()

  const [master, setMaster] = useState('')
  const [service, setService] = useState('')
  const [login, setLogin] = useState('')
  const [counter, setCounter] = useState(1)
  // Texto digitado no campo da versão: permite apagar o último dígito; o valor é fixado ao sair do campo.
  const [counterText, setCounterText] = useState('1')
  useEffect(() => setCounterText(String(counter)), [counter])
  // Link de receita inválido (ignorado): a pessoa precisa saber.
  const [linkInvalid, setLinkInvalid] = useState(false)
  const [policy, setPolicy] = useState<Policy>(DEFAULT_POLICY)
  const [cost, setCost] = useState<CostProfileId>(DEFAULT_COST_PROFILE)

  const [showMaster, setShowMaster] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  // A receita veio de um link (e não de um clique do usuário): se for fraca, avisamos.
  const [fromLink, setFromLink] = useState(false)
  // A marca da mestra está na tela: só então o aviso de privacidade ocupa espaço.
  const [markShown, setMarkShown] = useState(false)
  // Um link trocou o serviço (ou o formato) com a mestra já digitada: avisa, em vez de sobrescrever em silêncio.
  const [linkReplaced, setLinkReplaced] = useState<string | null>(null)

  const derivedSignature = useRef<string | null>(null)
  const derivedPolicy = useRef<Policy>(policy)
  const masterRef = useRef<HTMLInputElement>(null)
  const serviceRef = useRef<HTMLInputElement>(null)
  // Último fragmento de receita aplicado: fechar uma janela (#sobre, #forca) volta o
  // hash ao da receita, e reaplicá-la apagaria o que a pessoa editou depois.
  const appliedHash = useRef<string | null>(null)
  // Valores atuais, para o ouvinte de `hashchange` (criado uma vez) enxergar o estado de agora.
  const latest = useRef({ master: '', service: '' })
  latest.current = { master, service }

  // Uma receita no fragmento preenche tudo menos o segredo.
  //
  // Também escutamos `hashchange`: colar um link de receita na barra de
  // endereços da aba já aberta muda só o fragmento e NÃO recarrega a página —
  // sem isso, o link pareceria não funcionar. As âncoras da própria página
  // (#gerador, #faq) não são afetadas porque `decodeRecipe` devolve null para
  // qualquer fragmento que não seja uma receita.
  useEffect(() => {
    function applyFromHash(initial = false) {
      const hash = window.location.hash
      if (hash === appliedHash.current) return
      const recipe = decodeRecipe(hash)
      if (!recipe) {
        // Parece uma receita (#v=…) mas foi recusada: avisa, em vez de ignorar em silêncio.
        if (/^#v=/.test(hash)) {
          setLinkInvalid(true)
          setLinkReplaced(null) // o aviso antigo era de uma receita que já não vale
        }
        return
      }
      setLinkInvalid(false)
      appliedHash.current = hash
      const { master: typedMaster, service: typedService } = latest.current
      const replacing =
        !initial && (typedMaster.length > 0 || (typedService.trim() !== '' && typedService !== recipe.service))
      setLinkReplaced(replacing ? recipe.service || '—' : null)
      setService(recipe.service)
      setLogin(recipe.login)
      setCounter(recipe.counter)
      setPolicy(recipe.policy)
      setCost(recipe.cost)
      // O custo também muda a senha e fica nas opções avançadas: se não for o padrão, elas abrem.
      setAdvancedOpen(matchPreset(recipe.policy) === null || recipe.cost !== DEFAULT_COST_PROFILE)
      setFromLink(true)
      masterRef.current?.focus()
    }
    // "Compartilhar → DPGen" (app instalado) chega como ?url=…&text=…: só o
    // nome do serviço é aproveitado e a query é apagada da barra de endereços.
    function applyFromShare() {
      if (!isShareQuery(window.location.search)) return
      const shared = serviceFromShare(window.location.search)
      if (shared) setService(shared)
      history.replaceState(null, '', window.location.pathname + window.location.hash)
      masterRef.current?.focus()
    }
    // Voltar de uma página em cache (bfcache) não pode devolver a mestra digitada.
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setMaster('')
        reset()
      }
    }
    const onHashChange = () => applyFromHash()
    applyFromShare()
    applyFromHash(true)
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
      window.removeEventListener('pageshow', onPageShow)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `reset` é estável
  }, [])

  useEffect(() => {
    onPolicyChange?.(policy)
  }, [policy, onPolicyChange])

  // Senha nova: avisa a força do formato com que ela foi gerada (nunca a senha).
  useEffect(() => {
    if (!result) return
    onGenerated?.(derivedPolicy.current)
    // No celular o resultado nasce abaixo da dobra: traz para a tela e leva o foco do
    // teclado/leitor de tela até ele (o botão não é mais `disabled`, então não se perde).
    const title = document.getElementById('resultado-titulo')
    title?.focus({ preventScroll: true })
    // Centraliza o painel inteiro: a barra fixa "Gerar senha" cobre a base da tela no celular.
    title?.closest('section')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [result, onGenerated])

  const input: DerivationInput = useMemo(
    () => ({ master, service, login, counter, policy, cost }),
    [master, service, login, counter, policy, cost],
  )

  const activePreset = matchPreset(policy)
  const masterError = touched && master.length === 0 ? t.gen.validation.masterRequired : undefined
  const serviceError =
    touched && service.trim().length === 0 ? t.gen.validation.serviceRequired : undefined
  const canSubmit = master.length > 0 && service.trim().length > 0

  const stale = result !== null && derivedSignature.current !== signature(input)

  function handleSubmit() {
    if (status === 'working') return // `aria-disabled` em vez de `disabled`: o foco não se perde
    setTouched(true)
    if (!canSubmit) {
      // Leva o foco ao primeiro campo que falta (WCAG 3.3.1/2.4.3).
      if (master.length === 0) masterRef.current?.focus()
      else serviceRef.current?.focus()
      return
    }
    derivedSignature.current = signature(input)
    derivedPolicy.current = policy
    derive(input)
  }

  /** Enter em qualquer campo gera a senha (os campos não estão num <form>). */
  function submitOnEnter(event: React.KeyboardEvent) {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      handleSubmit()
    }
  }

  function applyPreset(id: PresetId) {
    setPolicy({ ...PRESETS[id] })
  }

  function handleClear() {
    clearClipboardNow()
    setMaster('')
    setService('')
    setLogin('')
    setCounter(1)
    setPolicy(DEFAULT_POLICY)
    setCost(DEFAULT_COST_PROFILE)
    setShowMaster(false)
    setTouched(false)
    setFromLink(false)
    setLinkReplaced(null)
    setLinkInvalid(false)
    setAdvancedOpen(false)
    onCleared?.()
    appliedHash.current = null
    derivedSignature.current = null
    reset()
    // Um fragmento de receita deixado na barra de endereços reapareceria ao
    // recarregar — limpar tudo tem que limpar isso também.
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    masterRef.current?.focus()
  }

  return (
    <section
      id="gerador"
      className="surface-card scroll-mt-20 p-4 sm:p-6"
      aria-labelledby="gerador-titulo"
    >
      <h2 id="gerador-titulo" className="sr-only">
        {t.gen.title}
      </h2>

      <div className="flex flex-col gap-4">
        <Field
          ref={masterRef}
          label={t.gen.master.label}
          placeholder={t.gen.master.placeholder}
          hint={t.gen.master.hint}
          error={masterError}
          type={showMaster ? 'text' : 'password'}
          value={master}
          onKeyDown={submitOnEnter}
          onChange={(event) => setMaster(event.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore="true"
          trailing={
            <div className="flex items-center gap-1">
              <FingerprintCheck master={master} request={fingerprint} onShownChange={setMarkShown} />
              <IconButton
                label={showMaster ? t.gen.master.hide : t.gen.master.show}
                onClick={() => setShowMaster((value) => !value)}
              >
                {showMaster ? (
                  <EyeOffIcon className="size-5" />
                ) : (
                  <EyeIcon className="size-5" />
                )}
              </IconButton>
            </div>
          }
        />

        {linkInvalid && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-warn/50 bg-warn/10 p-3 text-sm text-fg"
          >
            <AlertIcon className="mt-0.5 size-4 shrink-0 text-warn" />
            {t.gen.linkInvalid}
          </p>
        )}

        {linkReplaced !== null && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-warn/50 bg-warn/10 p-3 text-sm text-fg"
          >
            <AlertIcon className="mt-0.5 size-4 shrink-0 text-warn" />
            {t.gen.linkReplaced(linkReplaced)}
          </p>
        )}

        {fromLink && isWeakRecipe({ service, login, counter, policy, cost }) && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-warn/50 bg-warn/10 p-3 text-sm text-fg"
          >
            <AlertIcon className="mt-0.5 size-4 shrink-0 text-warn" />
            {t.gen.linkWarning}
          </p>
        )}

        <p className="-mt-2 text-xs text-fg-subtle">
          {t.gen.fingerprint.hint}{' '}
          {markShown && <span className="text-warn">{t.gen.fingerprint.privacy}</span>}
        </p>

        {/* Serviço e login são curtos: lado a lado a partir do tablet, para o
            cartão não virar uma coluna interminável em telas largas. */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            ref={serviceRef}
            label={t.gen.service.label}
            placeholder={t.gen.service.placeholder}
            hint={t.gen.service.hint}
            error={serviceError}
            value={service}
            onKeyDown={submitOnEnter}
            onChange={(event) => setService(event.target.value)}
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />

          <Field
            label={t.gen.login.label}
            placeholder={t.gen.login.placeholder}
            hint={t.gen.login.hint}
            value={login}
            onKeyDown={submitOnEnter}
            onChange={(event) => setLogin(event.target.value)}
            type="text"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>

        <div className="grid gap-4 min-[1100px]:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-6">
        {/* Versão */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ard-counter" className="text-sm font-medium text-fg">
            {t.gen.counter.label}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <IconButton
              label={t.gen.counter.decrease}
              disabled={counter <= MIN_COUNTER}
              onClick={() => setCounter((value) => Math.max(MIN_COUNTER, value - 1))}
              className="border border-border bg-surface-2 disabled:opacity-40"
            >
              <span className="text-xl leading-none">−</span>
            </IconButton>
            <input
              id="ard-counter"
              type="number"
              inputMode="numeric"
              min={MIN_COUNTER}
              max={MAX_COUNTER}
              value={counterText}
              onChange={(event) => {
                setCounterText(event.target.value)
                const parsed = Number.parseInt(event.target.value, 10)
                if (Number.isFinite(parsed) && parsed >= MIN_COUNTER && parsed <= MAX_COUNTER) {
                  setCounter(parsed)
                }
              }}
              onBlur={() => setCounterText(String(counter))}
              className="h-11 w-20 rounded-xl border border-field-border bg-surface text-center font-mono text-base text-fg tabular-nums outline-none focus:border-focus focus:ring-2 focus:ring-focus/30"
            />
            <IconButton
              label={t.gen.counter.increase}
              disabled={counter >= MAX_COUNTER}
              onClick={() => setCounter((value) => Math.min(MAX_COUNTER, value + 1))}
              className="border border-border bg-surface-2 disabled:opacity-40"
            >
              <span className="text-xl leading-none">+</span>
            </IconButton>
          </div>
          <p className="text-xs text-fg-subtle">{t.gen.counter.hint}</p>
        </div>

        {/* Formato — min-w-0 é obrigatório: itens de grid têm min-width auto, e
            sem isso a régua de chips rolável esticaria a coluna inteira. */}
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-sm font-medium text-fg">{t.gen.preset.label}</span>
          <div className="flex flex-wrap gap-2">
            {PRESET_ORDER.map((id) => (
              <Chip key={id} selected={activePreset === id} onClick={() => applyPreset(id)}>
                {t.gen.preset.options[id]}
              </Chip>
            ))}
            {activePreset === null && (
              <Chip selected onClick={() => setAdvancedOpen(true)}>
                {t.gen.preset.custom}
              </Chip>
            )}
          </div>
          <p className="text-xs text-fg-subtle">
            {activePreset ? t.gen.preset.descriptions[activePreset] : t.gen.advanced.warning}
          </p>
        </div>
        </div>

        <Disclosure
          open={advancedOpen}
          onToggle={() => setAdvancedOpen((value) => !value)}
          label={advancedOpen ? t.gen.advanced.hide : t.gen.advanced.show}
          icon={<SlidersIcon className="size-4" />}
        >
          <div className="flex flex-col gap-4">
            <AdvancedOptions
              policy={policy}
              cost={cost}
              onPolicyChange={setPolicy}
              onCostChange={setCost}
            />
          </div>
        </Disclosure>
      </div>

      {/* No celular a ação principal fica grudada na base da viewport enquanto
          o cartão rola — o polegar sempre alcança "Gerar". Em telas maiores o
          cartão inteiro cabe na tela, e uma barra fixa só cobriria campos. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-border bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] supports-[backdrop-filter]:bg-surface/80 supports-[backdrop-filter]:backdrop-blur-xl sm:static sm:-mx-6 sm:border-t-0 sm:bg-transparent sm:supports-[backdrop-filter]:bg-transparent sm:px-6 sm:backdrop-blur-none">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            onClick={handleSubmit}
            aria-disabled={status === 'working'}
            aria-busy={status === 'working'}
          >
            <KeyIcon className="size-5" />
            {status === 'working' ? t.gen.working : t.gen.submit}
          </Button>
          <IconButton
            label={t.gen.clear}
            onClick={handleClear}
            className="size-14 border border-border bg-surface-2"
          >
            <TrashIcon className="size-5" />
          </IconButton>
        </div>

        {status === 'working' && (
          <div className="mt-2">
            <div className="h-1 overflow-hidden rounded-full bg-surface-2">
              <div className="progress-sweep bg-accent h-full w-1/3 rounded-full" />
            </div>
            <p className="mt-1.5 text-xs text-fg-subtle">{t.gen.workingNote}</p>
          </div>
        )}
      </div>

      <div className="mt-4">
        {status === 'error' && error && (
          <div
            role="alert"
            className="animate-rise rounded-2xl border border-danger/40 bg-danger/5 p-4"
          >
            <p className="flex items-center gap-2 text-sm font-semibold text-danger">
              <AlertIcon className="size-4" />
              {t.gen.error.title}
            </p>
            <p className="mt-1 text-sm text-fg-muted">{t.gen.error[error.kind]}</p>
            {(locale === 'pt' || error.kind === 'unknown') && (
              <p className="mt-1 font-mono text-xs break-all text-fg-subtle">{error.message}</p>
            )}
          </div>
        )}

        {status !== 'error' && result && (
          <ResultPanel
            password={result.password}
            elapsedMs={result.elapsedMs}
            stale={stale}
            recipeUrl={recipeUrl(
              { service, login, counter, policy, cost },
              window.location.origin + window.location.pathname,
            )}
          />
        )}
      </div>
    </section>
  )
}
