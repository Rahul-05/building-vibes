import { useRef } from 'react'
import { MessageCircleQuestion } from 'lucide-react'
import { FlagDot } from './FlagSummary.jsx'
import { TextActions } from './CheckerKit.jsx'
import { useT } from '../i18n/index.jsx'

// Questions to ask the landlord, with Copy / Print / Share so they can leave
// the page with the visitor. The copy is user-initiated only; nothing is sent.
export default function Questions({ questions, placeName }) {
  const t = useT()
  const rootRef = useRef(null)
  const text = [
    placeName ? `${t('q.heading')} — ${placeName}` : t('q.heading'),
    '',
    ...questions.map((q, i) => `${i + 1}. ${q.text}`),
  ].join('\n')
  return (
    <section
      ref={rootRef}
      id="questions"
      aria-labelledby="questions-heading"
      className="print-target surface-flat p-4 sm:p-5"
    >
      <h2 id="questions-heading" className="flex items-center gap-2 text-h2 font-extrabold">
        <MessageCircleQuestion aria-hidden strokeWidth={2.75} className="shrink-0" /> {t('q.heading')}
      </h2>
      {placeName && <p className="mt-1 font-display font-extrabold wrap-anywhere">{placeName}</p>}
      <p className="mt-1 text-body-sm text-ink/70">{t('q.intro')}</p>
      <ol className="mt-2 divide-y divide-ink/10">
        {questions.map((q, i) => (
          <li key={q.id} className="flex items-start gap-3 py-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-canvas font-display text-meta font-extrabold text-ink">
              {t.num(i + 1)}
            </span>
            <p className="min-w-0 flex-1 font-semibold">{q.text}</p>
            {q.level !== 'general' && (
              <span className="flex shrink-0 items-center gap-1.5 pt-1 text-meta font-bold">
                <FlagDot level={q.level} size="h-3 w-3" /> {t(`level.${q.level}`)}
              </span>
            )}
          </li>
        ))}
      </ol>
      <TextActions
        text={text}
        title={placeName ? `${t('q.heading')} — ${placeName}` : t('q.heading')}
        filename="questions-to-ask.txt"
        copyLabel={t('q.copy')}
        printLabel={t('q.print')}
        printRef={rootRef}
        showDownload={false}
      />
    </section>
  )
}
