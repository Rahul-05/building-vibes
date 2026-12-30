import { useEffect, useId, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, Check, Copy, Download, ExternalLink, ListChecks, LoaderCircle, Lock, Route, Printer, ReceiptText, Scale, Share2, X } from 'lucide-react'
import { FlagDot } from './FlagSummary.jsx'
import { MoreDetail } from './VisualKit.jsx'
import { APP_NAME } from '../lib/brand.js'
import { useActionSwap } from '../lib/actionSwap.js'
import { useT } from '../i18n/index.jsx'

// Shared checker furniture (chunk 5): one question per screen, honest validation,
// answer-first outcome, letters that are never collapsed, and a user-initiated
// receipt. Deterministic checker logic stays in src/lib/*; this file only renders.
// Fill-in blanks and receipts live in component state only: never stored, never
// put in the URL. Copy/share/download/print happen only when the visitor taps.

export function CheckerTopBar({ title, onClose }) {
  const t = useT()
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
      <p className="label-soft">{title}</p>
      <button
        type="button"
        onClick={onClose}
        className="btn-secondary press min-h-11 px-3 py-1.5 text-body-sm"
      >
        <X aria-hidden size={18} strokeWidth={2} className="shrink-0" /> {t('checker.close')}
      </button>
    </div>
  )
}

// Intro: title + ≤14-word intro + optional diagram slot + 3-step
// pictogram strip (answer → pattern → next step) + privacy as one
// lock-chip line. Detail the old long intros carried now lives in the
// outcome/rule cards, where it is earned — not deleted from the product.
export function IntroHero({ icon: Icon, title, intro, privacy, visual, steps = true }) {
  const t = useT()
  const strip = [
    { icon: ListChecks, label: t('checker.steps.answer') },
    { icon: Scale, label: t('checker.steps.pattern') },
    { icon: Route, label: t('checker.steps.next') },
  ]
  return (
    <section className="surface-hero bg-paper p-5 sm:p-6">
      <div className="flex items-start gap-4">
        {Icon && (
          <span className="icon-tile h-12 w-12">
            <Icon aria-hidden size={24} strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-h1 font-extrabold">{title}</h1>
          <p className="mt-2 text-body font-semibold text-ink/80">{intro}</p>
        </div>
      </div>
      {visual && <div className="mt-5">{visual}</div>}
      {steps && (
        <ol className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2" aria-label={t('checker.steps.label')}>
          {strip.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2">
              {i > 0 && <ArrowRight aria-hidden size={16} strokeWidth={2} className="shrink-0 text-ink/70 rtl:-scale-x-100" />}
              <span className="inline-flex items-center gap-1.5 text-body-sm font-semibold text-ink/80">
                <s.icon aria-hidden size={18} strokeWidth={2} className="shrink-0 text-ink/60" />
                {s.label}
              </span>
            </li>
          ))}
        </ol>
      )}
      {privacy && (
        <p className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full bg-canvas-deep px-3 py-1.5 text-body-sm font-semibold text-ink/80">
          <Lock aria-hidden size={16} strokeWidth={2} className="shrink-0" />
          <span className="min-w-0">{privacy}</span>
        </p>
      )}
    </section>
  )
}

export function StepProgress({ step, total }) {
  const t = useT()
  const label = t('checker.step', { n: step + 1, total })
  return (
    <div>
      <p className="label-soft">{label}</p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step + 1}
        className="mt-2 flex gap-1.5"
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 flex-1 rounded-full transition-colors duration-200 ${i <= step ? 'bg-ink' : 'bg-canvas-deep'}`}
          />
        ))}
      </div>
    </div>
  )
}

export function ValidationError({ id, error, nonce = 0 }) {
  const ref = useRef(null)
  useEffect(() => {
    if (error) ref.current?.focus()
  }, [error, nonce])
  if (!error) return null
  return (
    <p
      ref={ref}
      id={id}
      tabIndex={-1}
      role="alert"
      className="fade-in mt-4 flex items-start gap-2 rounded-[20px] bg-sev-red-tint p-3 font-bold text-ink"
    >
      <AlertCircle aria-hidden size={20} strokeWidth={2} className="mt-0.5 shrink-0" />
      <span className="min-w-0">{error}</span>
    </p>
  )
}

// One question screen. Focus moves to the question heading when the step changes
// (not on first mount, so opening a checker never steals focus from the tap).
export function QuestionShell({ step, total, title, help, error, errorNonce, onSubmit, children, nav }) {
  const headingRef = useRef(null)
  const first = useRef(true)
  const prevStep = useRef(step)
  const errorId = useId()
  // Direction says where you went: forward arrives from the inline end,
  // back from the inline start (CSS flips both for RTL). First mount is
  // still — opening a checker is not a step.
  const direction = step === prevStep.current ? null : step > prevStep.current ? 'step-in-fwd' : 'step-in-back'
  useEffect(() => {
    prevStep.current = step
    if (first.current) {
      first.current = false
      return
    }
    headingRef.current?.focus()
  }, [step])
  return (
    <form
      className="surface-card bg-paper p-5 sm:p-6"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(errorId)
      }}
    >
      <StepProgress step={step} total={total} />
      <div key={step} className={direction || undefined}>
        <h2 ref={headingRef} tabIndex={-1} className="mt-4 text-h2 font-bold">
          {title}
        </h2>
        {help && <p className="mt-2 text-ink/80">{help}</p>}
        <div className="mt-5">{typeof children === 'function' ? children(errorId) : children}</div>
        <ValidationError id={errorId} error={error} nonce={errorNonce} />
      </div>
      {nav}
    </form>
  )
}

export function ChoiceList({ name, choices, value, onChange, labelFor, errorId, error }) {
  return (
    <div className="grid gap-3" role="radiogroup" aria-describedby={error ? errorId : undefined}>
      {choices.map((c) => (
        <label
          key={c}
          className={`surface-flat focus-shell press flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 font-bold ${
            value === c ? 'selected-choice' : 'bg-paper'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={c}
            checked={value === c}
            onChange={() => onChange(c)}
            aria-describedby={error ? errorId : undefined}
            className="h-5 w-5 shrink-0 accent-ink"
          />
          <span className="min-w-0 flex-1">{labelFor(c)}</span>
          {/* Reserved slot: the check fades/pops in place, text never shifts. */}
          <span aria-hidden className="grid w-5 shrink-0 place-items-center">
            <Check
              size={20}
              strokeWidth={2}
              className={`transition-[opacity,transform] duration-150 ${value === c ? 'scale-100 opacity-100' : 'scale-[0.6] opacity-0'}`}
            />
          </span>
        </label>
      ))}
    </div>
  )
}

export function MoneyField({ label, value, onChange, errorId, error, placeholder = '0' }) {
  return (
    <label className="block">
      <span className="label-soft">{label}</span>
      <span
        className={`surface-flat focus-shell mt-1 flex min-h-12 items-center bg-canvas px-3 ${
          error ? 'border-sev-red' : ''
        }`}
        dir="ltr"
      >
        <span aria-hidden className="font-bold text-ink/70">
          $
        </span>
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={12}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="ms-1 min-h-12 w-full min-w-0 bg-transparent text-body font-semibold placeholder:text-ink/70 focus:outline-none"
        />
      </span>
    </label>
  )
}

// Back in words beside Next; Next is never disabled. An invalid tap is answered
// by the inline error in QuestionShell, with focus moved to it.
export function StepNav({ onBack, nextLabel, onSkip, skipLabel }) {
  const t = useT()
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2">
      {onBack && (
        <button type="button" onClick={onBack} className="btn-secondary press">
          <ArrowLeft aria-hidden size={18} strokeWidth={2} className="shrink-0 rtl:-scale-x-100" />
          {t('checker.back')}
        </button>
      )}
      {onSkip && (
        <button
          type="button"
          onClick={onSkip}
          className="flex min-h-12 items-center px-2 font-bold underline decoration-1 underline-offset-4"
        >
          {skipLabel}
        </button>
      )}
      <button type="submit" className="btn-primary press ms-auto">
        {nextLabel || t('checker.next')}
        <ArrowRight aria-hidden size={18} strokeWidth={2} className="shrink-0 rtl:-scale-x-100" />
      </button>
    </div>
  )
}

export function DisclaimerChip({ text }) {
  return (
    <p className="inline-flex max-w-full items-center gap-2 rounded-[20px] bg-canvas-deep px-3 py-2 text-start text-body-sm font-semibold text-ink/80">
      <Scale aria-hidden size={16} strokeWidth={2} className="shrink-0" />
      <span className="min-w-0">{text}</span>
    </p>
  )
}

// Below-hero detail, collapsed (casual chunk 3): rule/numbers/reasons
// cards keep their heading visible and fold the body behind Show/Hide.
// Letters, scripts, official routes, receipts and crisis cards never use
// this — they stay fully visible.
export function CheckerDetail({ children, className = '' }) {
  const t = useT()
  return (
    <MoreDetail showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')} className={className}>
      {children}
    </MoreDetail>
  )
}

// The one outcome hero per checker: pattern language first, the big number or
// dollars beside it, disclaimer attached. Never a verdict.
export function OutcomeHero({ bg, level, eyebrow, title, blurb, bigValue, bigLabel, disclaimer, visual }) {
  const t = useT()
  const headingRef = useRef(null)
  useEffect(() => {
    headingRef.current?.focus()
  }, [])
  return (
    <section className="outcome-in surface-hero relative bg-paper p-6">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className={`inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1 text-meta font-semibold text-ink/80 ${bg || 'bg-canvas-deep'}`}>
            {level && <FlagDot level={level} />}
            <span className="min-w-0">
              {eyebrow}
              {level && <> · {t(`info.sev.${level}`)}</>}
            </span>
          </p>
          <h1 ref={headingRef} tabIndex={-1} className="mt-1 text-h1 font-extrabold" data-level={level}>
            {title}
          </h1>
          {bigValue != null && (
            <p className="mt-3">
              <span className="block font-display text-display font-extrabold leading-none" dir="auto">
                {bigValue}
              </span>
              {bigLabel && <span className="mt-1 block text-body-sm font-bold text-ink/80">{bigLabel}</span>}
            </p>
          )}
          {visual && <div className="mt-5 rounded-[20px] bg-canvas p-4 sm:p-5">{visual}</div>}
          {blurb && <p className="mt-3 text-ink/80">{blurb}</p>}
          {disclaimer && (
            <div className="mt-4">
              <DisclaimerChip text={disclaimer} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

// Official routes as full-width 48px rows, first one primary, right under the
// outcome so the next real-world step is never buried at the bottom.
export function OfficialRoutes({ heading, routes, primaryFirst = true }) {
  return (
    <section aria-label={heading} className="surface-card bg-paper p-5 sm:p-6">
      <h2 className="text-h2 font-bold">{heading}</h2>
      <ul className="mt-4 grid gap-3">
        {routes.map((r, i) => (
          <li key={r.id || r.href}>
            <a
              href={r.href}
              {...(r.external === false ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
              className={`press flex min-h-12 w-full items-center gap-3 px-4 py-3 text-start ${
                primaryFirst && i === 0 ? 'btn-primary justify-start' : 'surface-flat bg-paper hover:border-ink/30'
              }`}
            >
              {r.icon && <r.icon aria-hidden size={20} strokeWidth={2} className="shrink-0" />}
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{r.label}</span>
                {r.note && <span className="mt-0.5 block text-body-sm font-semibold text-ink/80">{r.note}</span>}
              </span>
              {r.external !== false && (
                <ExternalLink aria-hidden size={18} strokeWidth={2} className="shrink-0" />
              )}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function StatTile({ value, label, wide = false }) {
  return (
    <div className={`rounded-[20px] bg-canvas-deep/50 px-3 py-4 text-center ${wide ? 'col-span-2' : ''}`}>
      <span className="block font-display text-h1 font-extrabold" dir="auto">
        {value}
      </span>
      <span className="mt-1 block text-meta font-semibold leading-tight text-ink/70">{label}</span>
    </div>
  )
}

export function NextStep({ n, icon: Icon, title, children }) {
  const t = useT()
  return (
    <li className="surface-flat bg-canvas p-4">
      <h3 className="flex items-center gap-2 text-h3 font-bold">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-canvas-deep text-body-sm font-bold text-ink">
          {t.num(n)}
        </span>
        {Icon && <Icon aria-hidden size={20} strokeWidth={2} className="shrink-0" />}
        <span className="min-w-0">{title}</span>
      </h3>
      <div className="mt-3">{children}</div>
    </li>
  )
}

export function EvidenceList({ items }) {
  return (
    <ul className="grid gap-2">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2">
          <Check aria-hidden size={16} strokeWidth={2} className="mt-1 shrink-0 text-ink/50" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  )
}

// ------------------------------------------------------------- text actions

function printTarget(el) {
  if (!el) return window.print()
  const cleanup = () => {
    el.classList.remove('is-printing')
    document.body.classList.remove('printing-target')
    window.removeEventListener('afterprint', cleanup)
  }
  el.classList.add('is-printing')
  document.body.classList.add('printing-target')
  window.addEventListener('afterprint', cleanup)
  window.print()
  setTimeout(cleanup, 1000)
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Copy (primary) + Print + Download .txt + Share (Web Share, copy fallback).
// Feedback is announced; a blocked clipboard says so instead of failing silently.
export function TextActions({ text, title, filename, copyLabel, printLabel, printRef, showDownload = true }) {
  const t = useT()
  const [feedback, setFeedback] = useState(null)
  const [copyPhase, runCopy] = useActionSwap()
  const [sharePhase, runShare] = useActionSwap()
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const say = (msg) => {
    setFeedback(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setFeedback(null), 3000)
  }
  const copyText = async () => {
    await navigator.clipboard.writeText(text)
  }
  const copy = () =>
    runCopy(async () => {
      try {
        await copyText()
        say(t('checker.copied'))
      } catch {
        say(t('checker.copyFailed'))
        return false
      }
    })
  const share = () =>
    runShare(async () => {
      if (navigator.share) {
        try {
          await navigator.share({ title, text })
          say(t('checker.sharedCopied'))
          return
        } catch (err) {
          if (err?.name === 'AbortError') return 'idle'
        }
      }
      try {
        await copyText()
        say(t('checker.sharedCopied'))
      } catch {
        say(t('checker.copyFailed'))
        return false
      }
    })
  // Both labels stacked in one grid cell: the button keeps the wider
  // width, so the action row never shifts when the swap lands.
  const swapLabel = (phase, idle, done) => (
    <span className="grid text-start">
      <span aria-hidden={phase === 'done'} className={`col-start-1 row-start-1 ${phase === 'done' ? 'opacity-0' : ''}`}>{idle}</span>
      <span aria-hidden={phase !== 'done'} className={`col-start-1 row-start-1 ${phase === 'done' ? '' : 'opacity-0'}`}>{done}</span>
    </span>
  )
  const swapIcon = (phase, IdleIcon) =>
    phase === 'working' ? (
      <LoaderCircle aria-hidden size={18} strokeWidth={2} className="shrink-0 animate-spin" />
    ) : phase === 'done' ? (
      <Check aria-hidden size={18} strokeWidth={2} className="check-pop shrink-0" />
    ) : (
      <IdleIcon aria-hidden size={18} strokeWidth={2} className="shrink-0" />
    )
  return (
    <div className="no-print mt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} aria-busy={copyPhase === 'working'} className="btn-primary">
          {swapIcon(copyPhase, Copy)}
          {swapLabel(copyPhase, copyLabel || t('checker.copy'), t('checker.copied'))}
        </button>
        <button type="button" onClick={() => printTarget(printRef?.current)} className="btn-secondary press">
          <Printer aria-hidden size={18} strokeWidth={2} className="shrink-0" /> {printLabel || t('checker.print')}
        </button>
        {showDownload && (
          <button type="button" onClick={() => downloadText(filename || 'letter.txt', text)} className="btn-secondary press">
            <Download aria-hidden size={18} strokeWidth={2} className="shrink-0" /> {t('checker.download')}
          </button>
        )}
        <button type="button" onClick={share} aria-busy={sharePhase === 'working'} className="btn-secondary">
          {swapIcon(sharePhase, Share2)}
          {swapLabel(sharePhase, t('checker.share'), t('checker.copied'))}
        </button>
      </div>
      {/* Reserved height: feedback never pushes the letter below it. */}
      <p aria-live="polite" className="mt-2 min-h-6 text-body-sm font-bold text-ink/80">
        {feedback}
      </p>
    </div>
  )
}

// ------------------------------------------------------------- letters

// Fill the letter's blanks from the visitor's own typing. In-memory only.
// Placeholders the template already carries are replaced in place; a date goes
// on top and a name/address with nowhere to land is signed at the end.
export function fillLetter(text, { name = '', address = '', date = '', recipient = '' } = {}) {
  let out = String(text)
  let usedName = false
  let usedAddress = false
  let usedDate = false
  const swap = (pattern, value) => {
    if (!value) return false
    const next = out.replace(pattern, value)
    const changed = next !== out
    out = next
    return changed
  }
  usedName = swap(/\[your name\]/gi, name) || usedName
  usedAddress =
    swap(/\[(?:apartment and address|address and unit|forwarding address)\]/gi, address) || usedAddress
  swap(/\[name, phone, email if known\]/gi, recipient)
  usedDate = swap(/\[date if known\]/gi, date) || usedDate
  if (recipient && /^Hello,?$/m.test(out)) out = out.replace(/^Hello,?$/m, `Hello ${recipient},`)
  if (date && !usedDate) out = `${date}\n\n${out}`
  const signature = [name && !usedName ? name : '', address && !usedAddress ? address : '']
    .filter(Boolean)
    .join('\n')
  if (signature && !out.includes(signature)) out = `${out}\n\n${signature}`
  return out
}

const FILL_FIELDS = {
  name: { labelKey: 'checker.fill.name', autoComplete: 'name' },
  address: { labelKey: 'checker.fill.address', autoComplete: 'street-address' },
  recipient: { labelKey: 'checker.fill.recipient', autoComplete: 'off' },
  date: { labelKey: 'checker.fill.date', type: 'date' },
}

// A letter, always fully visible (never collapsed), with optional fill-blanks
// above it. The blanks only change the text on this screen and in the copy /
// print / download / share the visitor starts. Nothing is stored or sent.
export function LetterCard({ title, note, text, filename, testId, fields = ['name', 'address', 'date'], copyLabel }) {
  const t = useT()
  const [fills, setFills] = useState({ name: '', address: '', recipient: '', date: '' })
  const rootRef = useRef(null)
  const shown = fillLetter(text, {
    ...fills,
    date: fills.date ? t.date(fills.date) : '',
  })
  return (
    <div ref={rootRef} className="print-target">
      {note && <p className="text-body-sm font-bold text-ink/80">{note}</p>}
      {fields.length > 0 && (
        <fieldset className="no-print surface-flat mt-3 bg-paper p-3">
          <legend className="px-1 label-soft">
            {t('checker.fill.title')}
          </legend>
          <p className="text-body-sm text-ink/80">{t('checker.fill.intro')}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {fields.map((key) => {
              const field = FILL_FIELDS[key]
              return (
                <label key={key} className="block">
                  <span className="label-soft">
                    {t(field.labelKey)} <span className="font-semibold normal-case">({t('checker.fill.optional')})</span>
                  </span>
                  <input
                    type={field.type || 'text'}
                    dir="auto"
                    autoComplete={field.autoComplete}
                    value={fills[key]}
                    onChange={(e) => setFills((f) => ({ ...f, [key]: e.target.value }))}
                    maxLength={120}
                    className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-canvas px-3 text-body font-semibold"
                  />
                </label>
              )
            })}
          </div>
        </fieldset>
      )}
      <pre
        data-testid={testId}
        className="mt-3 whitespace-pre-wrap rounded-[20px] border border-dashed border-ink/25 bg-paper p-4 font-sans text-body-sm leading-relaxed wrap-anywhere"
      >
        {shown}
      </pre>
      <TextActions text={shown} title={title} filename={filename} copyLabel={copyLabel} printRef={rootRef} />
    </div>
  )
}

// ------------------------------------------------------------- receipt

// A result summary the visitor can copy/share/print. It contains only the lines
// handed to it (outcome, big number, official next step, date, disclaimer);
// checker answers are never in the URL and nothing is sent anywhere.
export function ReceiptCard({ tool, lines, filename = 'nyc-rent-hub-result.txt' }) {
  const t = useT()
  const rootRef = useRef(null)
  const now = new Date()
  const today = t.date(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
  )
  const text = [
    `${APP_NAME} — ${tool} — ${t('checker.receipt.title')}`,
    `${t('checker.receipt.date')}: ${today}`,
    '',
    ...lines.map((l) => (typeof l === 'string' ? l : `${l.label}: ${l.value}`)),
    '',
    t('checker.receipt.note'),
  ].join('\n')
  return (
    <section
      ref={rootRef}
      aria-label={t('checker.receipt.title')}
      className="print-target surface-flat bg-paper p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2 text-h2 font-bold">
        <ReceiptText aria-hidden size={22} strokeWidth={2} className="shrink-0" />
        {t('checker.receipt.title')}
      </h2>
      <p className="mt-1 label-soft">
        {APP_NAME} · {tool} · {today}
      </p>
      <dl className="mt-3 divide-y divide-ink/10">
        {lines.map((l, i) =>
          typeof l === 'string' ? (
            <div key={i} className="py-2 font-semibold">
              {l}
            </div>
          ) : (
            <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
              <dt className="text-body-sm font-bold text-ink/70">{l.label}</dt>
              <dd className="min-w-0 font-bold wrap-anywhere">{l.value}</dd>
            </div>
          ),
        )}
      </dl>
      <p className="mt-2 text-body-sm text-ink/80">{t('checker.receipt.note')}</p>
      <TextActions text={text} title={`${tool} — ${t('checker.receipt.title')}`} filename={filename} printRef={rootRef} />
    </section>
  )
}
