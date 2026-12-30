import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, Languages, LoaderCircle, Search } from 'lucide-react'
import { AVAILABLE, LANGUAGES, LANGUAGE_BY_CODE, NYC_POPULAR, useI18n } from '../i18n/index.jsx'

// Searchable language selector. NYC's most spoken languages are pinned on top, then every other
// language we have a dictionary for, each under its own name. Phones get a full width panel
// under the header; wider screens a dropdown.

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()

function nameIn(uiCode, code) {
  try {
    return new Intl.DisplayNames([uiCode, 'en'], { type: 'language', fallback: 'none' }).of(code) || ''
  } catch {
    return ''
  }
}

export default function LanguagePicker({ openRequest = 0, onPick } = {}) {
  const { t, language, loading, setLanguage } = useI18n()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [pendingCode, setPendingCode] = useState(null)
  const pickToken = useRef(0)
  const root = useRef(null)
  const input = useRef(null)
  const panelId = useId()
  const current = LANGUAGE_BY_CODE[language] || LANGUAGE_BY_CODE.en

  // Each language: its own name, plus its name in the current UI language (or English) to search by.
  const entries = useMemo(
    () =>
      LANGUAGES.filter((l) => AVAILABLE.has(l.code)).map((l) => {
        const local = nameIn(language, l.code) || l.name
        return { ...l, local, hint: fold(l.native) === fold(local) ? '' : local, haystack: fold([l.native, l.name, local, l.code].join(' ')) }
      }),
    [language],
  )
  const q = fold(query.trim())
  const matches = q ? entries.filter((e) => e.haystack.includes(q)) : entries
  const popular = NYC_POPULAR.map((c) => matches.find((e) => e.code === c)).filter(Boolean)
  const others = matches.filter((e) => !NYC_POPULAR.includes(e.code)).sort((a, b) => a.name.localeCompare(b.name))

  useEffect(() => {
    if (!open) return
    const onDown = (e) => root.current && !root.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    // Focus the search box with a mouse; on touch screens it would throw the keyboard over the list.
    if (window.matchMedia?.('(pointer: fine)').matches) input.current?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // The landing language strip's "More languages" chip opens this picker.
  useEffect(() => {
    if (openRequest > 0) setOpen(true)
  }, [openRequest])

  // The panel stays open with the row's spinner + check until the
  // dictionary actually lands (some are 200-420 kB), then closes — the
  // tap visibly registered before the whole UI swaps language.
  async function choose(code) {
    if (code === language && !pendingCode) {
      setOpen(false)
      setQuery('')
      return
    }
    const token = ++pickToken.current
    setPendingCode(code)
    onPick?.(code)
    try {
      await setLanguage(code)
    } finally {
      if (pickToken.current === token) {
        setPendingCode(null)
        setOpen(false)
        setQuery('')
      }
    }
  }

  const Row = ({ e, popular = false }) => (
    <li>
      <button
        type="button"
        onClick={() => choose(e.code)}
        aria-current={e.code === language ? 'true' : undefined}
        className={`flex w-full items-center gap-3 rounded-[20px] px-3 py-2 text-start transition-colors duration-150 hover:bg-canvas active:bg-canvas-deep/60 ${popular ? 'min-h-12 text-h3' : 'min-h-11'} ${e.code === language || e.code === pendingCode ? 'bg-canvas font-bold' : ''}`}
      >
        <span className="min-w-0 flex-1">
          <span lang={e.code} dir="auto" className="block font-bold leading-tight">{e.native}</span>
          {e.hint && <span className="block text-meta leading-tight text-ink/70">{e.hint}</span>}
        </span>
        {(e.code === language || e.code === pendingCode) && (
          <Check aria-hidden size={18} strokeWidth={2} className="check-pop shrink-0" />
        )}
        {(loading === e.code || pendingCode === e.code) && (
          <LoaderCircle aria-hidden size={18} strokeWidth={2} className="shrink-0 animate-spin text-ink/60" />
        )}
      </button>
    </li>
  )

  return (
    // min-w-0 all the way down; the label wraps rather than truncating (360px rule).
    <div ref={root} className="min-w-0 sm:relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${t('lang.button')}: ${current.native}`}
        className="press flex min-h-11 max-w-full min-w-0 items-center gap-2 rounded-full border border-ink/10 bg-paper px-3 py-2 text-body-sm font-semibold"
      >
        <Languages aria-hidden size={18} strokeWidth={2} className="shrink-0" />
        <span key={current.code} lang={current.code} className="label-swap min-w-0 text-start leading-tight wrap-anywhere">{current.native}</span>
        {loading && <span aria-hidden className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-canvas-deep" />}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={t('lang.button')}
          className="popover-in surface-card absolute inset-x-3 top-[4.5rem] z-[80] flex flex-col bg-paper p-3 sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-80"
        >
          <label className="surface-flat flex items-center gap-2 bg-canvas px-3">
            <Search aria-hidden size={16} strokeWidth={2} className="shrink-0" />
            <span className="sr-only">{t('lang.search')}</span>
            <input
              ref={input}
              type="search"
              dir="auto"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('lang.search')}
              autoComplete="off"
              className="min-h-11 min-w-0 flex-1 bg-transparent font-semibold text-ink placeholder:text-ink/70 focus:outline-none"
            />
          </label>
          <div className="mt-2 max-h-[min(60dvh,26rem)] overflow-y-auto overscroll-contain">
            {popular.length > 0 && (
              <>
                <p className="px-3 pb-1 pt-2 label-soft">{t('lang.popular')}</p>
                <ul>{popular.map((e) => <Row key={e.code} e={e} popular />)}</ul>
              </>
            )}
            {others.length > 0 && (
              <>
                <p className="mt-1 border-t border-ink/10 px-3 pb-1 pt-3 label-soft">{t('lang.all')}</p>
                <ul>{others.map((e) => <Row key={e.code} e={e} />)}</ul>
              </>
            )}
            {!matches.length && <p className="px-3 py-4 text-body-sm font-semibold text-ink/70">{t('lang.none', { query: query.trim() })}</p>}
          </div>
          <p className="mt-2 border-t border-ink/10 px-1 pt-2 text-meta text-ink/70">{t('lang.more')}</p>
        </div>
      )}
    </div>
  )
}
