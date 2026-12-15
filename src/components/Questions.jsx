import { MessageCircleQuestion } from 'lucide-react'
import { FlagDot } from './FlagSummary.jsx'
import { useT } from '../i18n/index.jsx'

export default function Questions({ questions }) {
  const t = useT()
  return (
    <section id="questions" aria-labelledby="questions-heading" className="surface-flat p-4 sm:p-5">
      <h2 id="questions-heading" className="flex items-center gap-2 text-h2 font-extrabold">
        <MessageCircleQuestion aria-hidden strokeWidth={2.75} /> {t('q.heading')}
      </h2>
      <p className="mt-1 text-body-sm text-ink/70">{t('q.intro')}</p>
      <ol className="mt-2 divide-y divide-ink/10">
        {questions.map((q, i) => (
          <li key={q.id} className="flex items-start gap-3 py-3">
            <span className="w-5 shrink-0 font-display text-h3 font-extrabold">{t.num(i + 1)}</span>
            <p className="min-w-0 flex-1 font-medium">{q.text}</p>
            {q.level !== 'general' && (
              <span className="flex shrink-0 items-center gap-1.5 pt-1 text-meta font-bold">
                <FlagDot level={q.level} size="h-3 w-3" /> {t(`level.${q.level}`)}
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
