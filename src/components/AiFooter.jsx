import { useT } from '../i18n/index.jsx'
import { citedSections } from '../lib/citations.js'
import { jumpToSection } from './Accordion.jsx'

// The "public record information, not advice" line under anything the AI helper wrote. The
// frontend adds it (not the Worker), so it reads right in every language.
export default function AiFooter({ className = '' }) {
  const t = useT()
  return <p className={`inline-block rounded-[20px] bg-canvas-deep px-4 py-1 text-body-sm font-semibold text-ink/80 ${className}`}>{t('ai.footer')}</p>
}

// Honest short disclosure near every AI surface: mistakes happen, check the
// official record, and the free AI service may use and review what is sent.
export function AiDisclosure({ className = '' }) {
  const t = useT()
  return <p className={`text-body-sm text-ink/70 ${className}`}>{t('ai.disclosure')}</p>
}

// Tappable chips naming the record sections an AI answer mentions, so the
// visitor can read the source itself instead of trusting the summary.
export function CitationChips({ text, className = '' }) {
  const t = useT()
  const sections = citedSections(text)
  if (!sections.length) return null
  return (
    <div className={`no-print flex flex-wrap items-center gap-2 ${className}`}>
      <span className="text-body-sm font-bold text-ink/70">{t('ai.citedSections')}</span>
      {sections.map((section) => (
        <button key={section.id} type="button" onClick={() => jumpToSection(section.id)} className="chip press">
          {t(section.labelKey)}
        </button>
      ))}
    </div>
  )
}
