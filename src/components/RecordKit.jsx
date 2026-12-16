import { useRef } from 'react'
import { FileText } from 'lucide-react'
import { TextActions } from './CheckerKit.jsx'

// Shared furniture for the record-building checkers (diary/HP, succession/SOI):
// fields, mode picker, and printable sheets that are never collapsed. All
// values live in component state only — never stored, never in a URL.

export function TextField({ label, value, onChange, type = 'text', placeholder, inputMode, maxLength = 140 }) {
  return (
    <label className="block">
      <span className="text-meta font-bold uppercase tracking-wide text-ink/70">{label}</span>
      <input
        type={type}
        dir="auto"
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className="surface-flat focus-shell mt-1 block min-h-12 w-full bg-cream px-3 text-body font-medium placeholder:text-ink/70"
      />
    </label>
  )
}

export function TextArea({ label, value, onChange, placeholder, rows = 3 }) {
  return (
    <label className="block">
      <span className="text-meta font-bold uppercase tracking-wide text-ink/70">{label}</span>
      <textarea
        dir="auto"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={600}
        rows={rows}
        className="surface-flat focus-shell mt-1 block w-full bg-cream px-3 py-2 text-body font-medium placeholder:text-ink/70"
      />
    </label>
  )
}

export function ChipGroup({ label, options, value, onChange, labelFor, multi = false }) {
  const toggle = (id) => {
    if (!multi) return onChange(value === id ? '' : id)
    const list = value || []
    onChange(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  }
  const active = (id) => (multi ? (value || []).includes(id) : value === id)
  return (
    <div>
      {label && (
        <p className="text-meta font-bold uppercase tracking-wide text-ink/70">{label}</p>
      )}
      <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={active(id)}
            onClick={() => toggle(id)}
            className={`chip press min-h-11 ${active(id) ? 'bg-sunny' : 'bg-paper'}`}
          >
            {labelFor(id)}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ModePicker({ label, modes, mode, onMode, labelFor, bodyFor, className = '' }) {
  return (
    <section aria-label={label} className={`surface-card bg-paper p-5 sm:p-6 ${className}`}>
      <h2 className="text-h2 font-extrabold">{label}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={label}>
        {modes.map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mode === id}
            onClick={() => onMode(id)}
            className={`surface-flat press min-h-12 p-4 text-start ${mode === id ? 'border-[2.5px] border-ink bg-sunny shadow-pop-sm' : 'bg-cream hover:border-ink/50'}`}
          >
            <Icon aria-hidden size={24} strokeWidth={2.5} />
            <span className="mt-2 block font-display text-h3 font-extrabold leading-tight">{labelFor(id)}</span>
            <span className="mt-1 block text-body-sm text-ink/80">{bodyFor(id)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function Card({ heading, children, icon: Icon, className = '' }) {
  return (
    <section className={`surface-card bg-paper p-5 sm:p-6 ${className}`} aria-label={heading}>
      <h2 className="flex items-center gap-2 text-h2 font-extrabold">
        {Icon && <Icon aria-hidden size={22} strokeWidth={2.5} className="shrink-0" />}
        <span className="min-w-0">{heading}</span>
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

// A printable record/letter, always open (never collapsed), with copy/print/
// download/share actions. testId lets SSR checks find the sheet.
export function SheetCard({ heading, note, text, title, filename, testId, className = '' }) {
  const ref = useRef(null)
  return (
    <Card heading={heading} icon={FileText} className={className}>
      <div ref={ref} className="print-target">
        {note && <p className="text-body-sm font-bold text-ink/80">{note}</p>}
        <pre
          data-testid={testId}
          className="mt-3 whitespace-pre-wrap rounded-[14px] border-2 border-dashed border-ink/40 bg-paper p-4 font-sans text-body-sm leading-relaxed wrap-anywhere"
        >
          {text}
        </pre>
        <TextActions text={text} title={title} filename={filename} printRef={ref} />
      </div>
    </Card>
  )
}

export const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
