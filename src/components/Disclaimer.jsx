import { Info } from 'lucide-react'
import { useT } from '../i18n/index.jsx'

export default function Disclaimer({ className = '' }) {
  const t = useT()
  return (
    // Smaller on phones so it stays one line; the fixed radius means that if a very narrow screen
    // does wrap it, the chip becomes a rounded box rather than a pinched pill.
    <p className={`inline-flex max-w-full items-center gap-2 rounded-[20px] bg-canvas-deep px-3 py-1.5 text-start text-meta font-semibold text-ink/80 sm:px-4 sm:text-body-sm ${className}`}>
      <Info aria-hidden size={16} strokeWidth={2} className="shrink-0" />
      {t('disclaimer')}
    </p>
  )
}
