import { useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { cx } from '../ui/primitives'
import { AlertIcon, ChevronDownIcon, ShieldIcon } from '../ui/icons'
import { FlowDiagram } from './FlowDiagram'

function Intro({ children }: { children: ReactNode }) {
  return <p className="mb-5 max-w-2xl text-sm text-pretty text-fg-muted">{children}</p>
}

// ---------------------------------------------------------------------------

export function HowItWorks() {
  const { t } = useI18n()
  return (
    <div>
      <Intro>{t.how.subtitle}</Intro>
      <ol className="mb-6 grid gap-4 sm:grid-cols-3">
        {t.how.steps.map((step, index) => (
          <li key={step.title} className="rounded-2xl border border-border bg-surface-2/50 p-5">
            <span className="border border-border-strong bg-surface-2 text-accent-fg mb-3 inline-flex size-8 items-center justify-center rounded-full font-mono text-sm font-bold">
              {index + 1}
            </span>
            <h3 className="text-base font-semibold text-fg">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{step.body}</p>
          </li>
        ))}
      </ol>
      <FlowDiagram />
    </div>
  )
}

// ---------------------------------------------------------------------------

export function Security() {
  const { t } = useI18n()
  return (
    <div>
      <Intro>{t.sec.subtitle}</Intro>
      <div className="grid gap-6 lg:grid-cols-2">
        <ThreatColumn
          tone="ok"
          icon={<ShieldIcon className="size-5" />}
          title={t.sec.protectsTitle}
          items={t.sec.protects}
        />
        <ThreatColumn
          tone="warn"
          icon={<AlertIcon className="size-5" />}
          title={t.sec.limitsTitle}
          items={t.sec.limits}
        />
      </div>
    </div>
  )
}

function ThreatColumn({
  tone,
  icon,
  title,
  items,
}: {
  tone: 'ok' | 'warn'
  icon: ReactNode
  title: string
  items: ReadonlyArray<{ title: string; body: string }>
}) {
  const accent = tone === 'ok' ? 'text-ok' : 'text-warn'
  const edge = tone === 'ok' ? 'border-l-ok' : 'border-l-warn'
  return (
    <div className="rounded-2xl border border-border bg-surface-2/50 p-5 sm:p-6">
      <h3 className={cx('mb-4 flex items-center gap-2 text-sm font-semibold', accent)}>
        {icon}
        {title}
      </h3>
      <ul className="flex flex-col gap-4">
        {items.map((item) => (
          <li key={item.title} className={cx('border-l-2 pl-4', edge)}>
            <h4 className="text-sm font-semibold text-fg">{item.title}</h4>
            <p className="mt-1 text-sm leading-relaxed text-fg-muted">{item.body}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------------------

export function Practice() {
  const { t } = useI18n()
  return (
    <div>
      <Intro>{t.compat.subtitle}</Intro>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {t.compat.tips.map((tip) => (
          <li key={tip.title} className="rounded-2xl border border-border bg-surface-2/50 p-5">
            <h3 className="text-sm font-semibold text-fg">{tip.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{tip.body}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------------------

export function Faq() {
  const { t } = useI18n()
  const [open, setOpen] = useState<number | null>(0)

  return (
    <div>
      <div className="surface-card divide-y divide-[var(--color-border)] overflow-hidden">
        {t.faq.items.map((item, index) => {
          const expanded = open === index
          return (
            <div key={item.q}>
              <h3>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`faq-${index}`}
                  onClick={() => setOpen(expanded ? null : index)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-surface-2"
                >
                  <span className="text-sm font-medium text-pretty text-fg">{item.q}</span>
                  <ChevronDownIcon
                    className={cx(
                      'size-4 shrink-0 text-fg-subtle transition-transform',
                      expanded && 'rotate-180',
                    )}
                  />
                </button>
              </h3>
              {expanded && (
                <div id={`faq-${index}`} className="animate-rise px-5 pb-5">
                  <p className="max-w-3xl text-sm leading-relaxed text-pretty text-fg-muted">
                    {item.a}
                  </p>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
