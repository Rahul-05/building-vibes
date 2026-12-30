import { useEffect, useId, useRef, useState } from 'react'
import { LoaderCircle, MapPin, Search } from 'lucide-react'
// Direct geosearch import (not data/index.js): suggestions are on the landing
// page, the rest of the data layer is a lazy chunk loaded on search.
import { suggestAddresses } from '../data/geosearch.js'
import { useT } from '../i18n/index.jsx'
import { MicButton, VoiceNote } from './VoiceButtons.jsx'

// One input, debounced GeoSearch suggestions, keyboard friendly.
// onSearch receives either a resolved place (picked suggestion) or the raw text.
// dropUp opens the suggestions above the input (for the compare tray at the screen's bottom edge);
// listMaxHeight caps that list to the room actually available.
export default function AddressSearch({
  onSearch,
  compact = false,
  initialValue = '',
  dropUp = false,
  listMaxHeight,
  placeholder,
  submitLabel,
  disabled = false,
}) {
  const t = useT()
  const [text, setText] = useState(initialValue)
  const [suggestions, setSuggestions] = useState([])
  const [active, setActive] = useState(-1)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const listId = useId()
  const skipNext = useRef(false)

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false
      return
    }
    if (text.trim().length < 3) {
      setSuggestions([])
      setPending(false)
      return
    }
    // Pending from the first keystroke past 2 chars: a slow phone must
    // never look like the search ignored you.
    setPending(true)
    setOpen(true)
    const controller = new AbortController()
    const t = setTimeout(() => {
      suggestAddresses(text, { signal: controller.signal })
        .then((s) => {
          setSuggestions(s)
          setActive(-1)
          setOpen(true)
        })
        .catch(() => {}) // suggestions are a nicety; ignore failures
        .finally(() => { if (!controller.signal.aborted) setPending(false) })
    }, 250)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [text])

  function choose(place) {
    if (disabled) return
    skipNext.current = true
    setText(place.label)
    setOpen(false)
    setPending(false)
    onSearch(place)
  }

  function submit(e) {
    e.preventDefault()
    if (open && active >= 0 && suggestions[active]) return choose(suggestions[active])
    const q = text.trim()
    if (!q || disabled) return
    setOpen(false)
    setPending(false)
    onSearch(q)
  }

  function onKeyDown(e) {
    if (!open || !suggestions.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1))
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showList = open && suggestions.length > 0
  const showPending = open && pending && suggestions.length === 0

  return (
    <form onSubmit={submit} role="search" aria-busy={pending} className="relative z-50 w-full">
      <label htmlFor={`${listId}-input`} className="sr-only">{t('search.label')}</label>
      <div className={`surface-card focus-shell flex items-center gap-2 bg-paper text-ink ${compact ? 'p-1.5 ps-4' : 'p-2 ps-4 sm:p-2.5 sm:ps-5'}`}>
        {pending ? (
          <LoaderCircle aria-hidden className="shrink-0 animate-spin text-ink/60" size={22} strokeWidth={2} />
        ) : (
          <MapPin aria-hidden className="shrink-0 text-ink/60" size={22} strokeWidth={2} />
        )}
        <input
          id={`${listId}-input`}
          type="text"
          dir="auto"
          inputMode="search"
          autoComplete="off"
          placeholder={placeholder ?? t('search.placeholder')}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => suggestions.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          role="combobox"
          aria-expanded={showList || showPending}
          aria-controls={showList ? listId : undefined}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className="min-w-0 flex-1 bg-transparent font-semibold text-ink placeholder:text-ink/70 focus:outline-none text-body"
        />
        {!compact && (
          <MicButton disabled={disabled} onTranscript={(transcript) => setText(transcript)} />
        )}
        <button
          type="submit"
          disabled={disabled}
          className={`btn-primary shrink-0 disabled:opacity-50 ${compact ? 'min-h-12 px-3 py-2 text-body-sm' : 'max-w-[9rem] px-3.5 py-3 text-center text-body-sm leading-tight sm:max-w-none sm:whitespace-nowrap sm:px-6 sm:text-body'}`}
        >
          <Search aria-hidden size={20} strokeWidth={2} className="shrink-0" />
          <span className="min-w-0 leading-tight wrap-anywhere">{submitLabel ?? t('search.submit')}</span>
        </button>
      </div>

      {!compact && <VoiceNote className="mt-2 ps-2" />}
      {showPending && (
        <p
          role="status"
          className={`${dropUp ? 'popover-in-up bottom-full mb-2' : 'popover-in top-full mt-2'} absolute inset-x-2 z-[60] flex min-h-12 items-center gap-3 rounded-[20px] border border-ink/10 bg-paper px-4 py-3 font-semibold text-ink shadow-soft`}
        >
          <LoaderCircle aria-hidden className="shrink-0 animate-spin text-ink/60" size={18} strokeWidth={2} />
          {t('search.searching')}
        </p>
      )}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          style={listMaxHeight ? { maxHeight: listMaxHeight } : undefined}
          className={`${dropUp ? 'popover-in-up' : 'popover-in'} absolute inset-x-2 z-[60] max-h-80 overflow-y-auto overscroll-contain rounded-[20px] ${dropUp ? 'bottom-full mb-2' : 'top-full mt-2'} border border-ink/10 bg-paper shadow-soft text-start text-ink`}
        >
          {suggestions.map((s, i) => (
            <li
              key={`${s.bbl}-${s.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
              className={`flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 transition-colors duration-150 ${i === active ? 'bg-canvas-deep/50 font-bold' : 'hover:bg-canvas active:bg-canvas-deep/50'}`}
            >
              <MapPin aria-hidden size={16} strokeWidth={2} className="shrink-0 text-ink/50" />
              <span className="min-w-0 flex-1 font-semibold leading-snug text-ink wrap-anywhere">{s.name}</span>
              <span className="ms-auto shrink-0 text-meta font-semibold text-ink/70">{s.borough}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
