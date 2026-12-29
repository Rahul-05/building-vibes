import { useRef } from 'react'
import { FlagDot } from './FlagSummary.jsx'
import { TextActions } from './CheckerKit.jsx'
import { ChecklistMeter, InfoHead, MoreDetail } from './VisualKit.jsx'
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
  const byLevel = (level) => questions.filter((q) => q.level === level).length
  return (
    <section
      ref={rootRef}
      aria-labelledby="questions-heading"
      className="print-target"
    >
      <h2 id="questions-heading" className="sr-only">{t('q.heading')}</h2>
      <InfoHead caveat={placeName || undefined}>
        <ChecklistMeter
          done={byLevel('red') + byLevel('yellow')}
          total={questions.length}
          display={`${t.num(questions.length)}`}
          label={t('info.questionsToAsk')}
          segments={[
            { label: t('info.sev.red'), value: byLevel('red'), display: t.num(byLevel('red')), state: 'bad' },
            { label: t('info.sev.yellow'), value: byLevel('yellow'), display: t.num(byLevel('yellow')), state: 'warn' },
            { label: t('info.sev.general'), value: byLevel('general'), display: t.num(byLevel('general')), state: 'off' },
          ].filter((segment) => segment.value > 0)}
        />
      </InfoHead>
      <MoreDetail className="mt-2" showLabel={t('visual.moreDetail')} hideLabel={t('visual.lessDetail')}>
        <p className="text-body-sm text-ink/80">{t('q.intro')}</p>
      </MoreDetail>
      <ol className="mt-2 divide-y divide-ink/10">
        {questions.map((q, i) => (
          <li key={q.id} className="flex items-start gap-3 py-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-canvas-deep text-meta font-bold text-ink">
              {t.num(i + 1)}
            </span>
            <p className="min-w-0 flex-1 font-semibold">{q.text}</p>
            {q.level !== 'general' && (
              <span className="flex shrink-0 items-center gap-1.5 pt-1 text-meta font-bold">
                <FlagDot level={q.level} size="h-3 w-3" /> {t(`info.sev.${q.level}`)}{q.level === 'red' ? ` · ${t('info.askFirst')}` : ''}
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
