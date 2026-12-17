import { useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { entropyBits } from '../../crypto/render'
import type { Policy } from '../../crypto/spec'
import {
  bitsPerExtraChar,
  crackTime,
  METER_MAX_BITS,
  minLengthFor,
  quantumBits,
  STRENGTH_BITS,
  strengthOf,
  type Strength,
} from '../../crypto/strength'
import { Disclosure, cx } from '../ui/primitives'
import { InfoIcon } from '../ui/icons'

const LEVEL_STYLE: Record<Strength, { bar: string; text: string }> = {
  weak: { bar: 'bg-danger', text: 'text-danger' },
  fair: { bar: 'bg-warn', text: 'text-warn' },
  good: { bar: 'bg-ok', text: 'text-ok' },
  excellent: { bar: 'bg-signature', text: 'text-accent-fg' },
}

const SCALE_ORDER: Strength[] = ['weak', 'fair', 'good', 'excellent']
const TICK_BITS = [STRENGTH_BITS.fair, STRENGTH_BITS.good, STRENGTH_BITS.excellent]

/** Início de cada faixa, em % da largura da barra. */
const SCALE_STARTS = [0, ...TICK_BITS].map((bits) => (bits / METER_MAX_BITS) * 100)

/** Marcas de corte da escala, em % da largura da barra. */
const TICKS = TICK_BITS.map((bits) => (bits / METER_MAX_BITS) * 100)

/**
 * Medidor de entropia, sempre visível e reativo ao formato escolhido: mostra os
 * bits, a faixa de força, uma estimativa de tempo de ataque, uma dica para melhorar
 * e um adendo expansível que explica o que é entropia e o que ela NÃO diz.
 * Mede a senha GERADA, não a senha-mestra (o adendo avisa isso).
 */
export function EntropyMeter({
  policy,
  defaultOpen = false,
  showTitle = true,
}: {
  policy: Policy
  defaultOpen?: boolean
  showTitle?: boolean
}) {
  const { t, locale } = useI18n()
  const [open, setOpen] = useState(defaultOpen)

  let bits: number
  try {
    bits = entropyBits(policy)
  } catch {
    return null // política momentaneamente inválida: não há o que medir
  }

  const level = strengthOf(bits)
  const style = LEVEL_STYLE[level]
  const fill = Math.min(100, (bits / METER_MAX_BITS) * 100)
  const m = t.gen.meter

  const number = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US', {
    maximumFractionDigits: 1,
    notation: 'compact',
  })
  const time = crackTime(bits)
  const crack =
    time.unit === 'instant' || time.unit === 'universe'
      ? m.crack[time.unit]
      : m.crack[time.unit](number.format(time.value))

  const goodLength = bits < STRENGTH_BITS.good ? minLengthFor(policy, STRENGTH_BITS.good) : null
  const perChar = bitsPerExtraChar(policy)
  const levelName = m.levels.good

  return (
    <section
      aria-labelledby="medidor-titulo"
      className="rounded-2xl border border-border bg-surface-2/50 p-4"
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3
          id="medidor-titulo"
          className={cx('text-sm font-semibold text-fg', !showTitle && 'sr-only')}
        >
          {m.title}
        </h3>
        <span className={cx('ml-auto text-sm font-bold', style.text)}>{m.levels[level]}</span>
      </div>

      <div
        role="meter"
        aria-label={m.title}
        aria-valuemin={0}
        aria-valuemax={METER_MAX_BITS}
        aria-valuenow={Math.round(bits)}
        aria-valuetext={`${m.bits(bits)}, ${m.levels[level]}`}
        className="relative h-2.5 w-full overflow-hidden rounded-full bg-border"
      >
        <div
          className={cx('h-full rounded-full transition-all duration-300', style.bar)}
          style={{ width: `${fill}%` }}
        />
        {TICKS.map((left) => (
          <span
            key={left}
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-bg/80"
            style={{ left: `${left}%` }}
          />
        ))}
      </div>
      {/* Cada rótulo começa no início da sua faixa (0, 60, 80 e 110 bits). */}
      <div className="relative mt-1 h-4 font-mono text-[0.625rem] text-fg-subtle" aria-hidden="true">
        {SCALE_ORDER.map((id, index) => (
          <span
            key={id}
            className={cx(
              'absolute top-0 whitespace-nowrap',
              // Em tela estreita "Razoável" e "Forte" se encostariam: a cor já diz a faixa.
              (id === 'fair' || id === 'good') && 'hidden sm:block',
            )}
            style={id === 'excellent' ? { right: 0 } : { left: `${SCALE_STARTS[index]}%` }}
          >
            {m.levels[id]}
          </span>
        ))}
      </div>

      <p className="mt-3 text-sm text-fg">
        <span className="font-mono font-semibold tabular-nums">{m.bits(bits)}</span>
      </p>
      <p className="mt-1 text-xs leading-relaxed text-fg-muted">
        {m.crack.lead} <strong className="text-fg">{crack}</strong> ({m.crack.assumption}).
      </p>

      <p className="mt-1 text-xs leading-relaxed text-fg-muted">
        {m.quantum(String(Math.round(quantumBits(bits))))}
      </p>

      {bits < STRENGTH_BITS.good && (
        <p className="mt-2 text-xs text-warn">
          {goodLength !== null ? m.tip(goodLength, levelName) : m.tipImpossible}
        </p>
      )}

      <Disclosure
        open={open}
        onToggle={() => setOpen((value) => !value)}
        label={m.whatIs}
        icon={<InfoIcon className="size-4" />}
      >
        <div className="flex flex-col gap-3 pb-1 text-sm leading-relaxed text-fg-muted">
          <p>{m.explain.intro}</p>
          <p>{m.explain.calc(perChar === null ? null : number.format(perChar))}</p>

          <h4 className="mt-1 text-xs font-semibold tracking-[0.12em] text-fg uppercase">
            {m.explain.scaleTitle}
          </h4>
          <ul className="flex flex-col gap-2">
            {m.explain.scale.map((row, index) => (
              <li key={row.range} className="rounded-xl border border-border bg-surface p-3">
                <span
                  className={cx(
                    'font-mono text-xs font-semibold',
                    LEVEL_STYLE[SCALE_ORDER[index]!].text,
                  )}
                >
                  {row.range} · {row.name}
                </span>
                <span className="mt-0.5 block text-xs">{row.text}</span>
              </li>
            ))}
          </ul>

          <h4 className="mt-1 text-xs font-semibold tracking-[0.12em] text-fg uppercase">
            {m.explain.quantumTitle}
          </h4>
          <p className="border-l-2 border-focus pl-3 text-xs">{m.explain.quantum}</p>

          <h4 className="mt-1 text-xs font-semibold tracking-[0.12em] text-fg uppercase">
            {m.explain.limitsTitle}
          </h4>
          <ul className="flex flex-col gap-2">
            {m.explain.limits.map((text) => (
              <li key={text} className="border-l-2 border-warn pl-3 text-xs">
                {text}
              </li>
            ))}
          </ul>
        </div>
      </Disclosure>
    </section>
  )
}
