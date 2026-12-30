import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Volume2 } from 'lucide-react'
import { useT } from '../i18n/index.jsx'

// Voice in and out with the browser's own Web Speech tools. Nothing is recorded,
// stored, or sent by this site: recognition audio goes to the browser maker's
// speech service (the copy next to the mic says so), and read aloud uses the
// voices already on the device. Both buttons hide themselves when the browser
// cannot do the job in the visitor's language, so typing and reading always remain.

const recognitionCtor = () =>
  typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null

export function useVoiceInputSupported() {
  const [supported, setSupported] = useState(false)
  useEffect(() => setSupported(Boolean(recognitionCtor())), [])
  return supported
}

// Push to talk: one short burst, transcript handed to onTranscript for the
// visitor to check and edit before anything is sent.
export function MicButton({ onTranscript, disabled = false, className = '' }) {
  const t = useT()
  const supported = useVoiceInputSupported()
  const [listening, setListening] = useState(false)
  const [failed, setFailed] = useState(false)
  const recognitionRef = useRef(null)

  useEffect(() => () => recognitionRef.current?.abort(), [])

  if (!supported) return null

  function toggle() {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    const Ctor = recognitionCtor()
    if (!Ctor) return
    const recognition = new Ctor()
    recognitionRef.current = recognition
    recognition.lang = t.code
    recognition.interimResults = false
    recognition.continuous = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim()
      if (transcript) onTranscript(transcript)
    }
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') setFailed(true)
    }
    recognition.onend = () => setListening(false)
    setFailed(false)
    try {
      recognition.start()
      setListening(true)
    } catch {
      setFailed(true)
    }
  }

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-pressed={listening}
        aria-label={listening ? t('ai.voiceListening') : t('ai.voiceInput')}
        title={listening ? t('ai.voiceListening') : t('ai.voiceInput')}
        className={`press relative grid h-11 w-11 shrink-0 place-items-center rounded-full border text-ink transition-colors duration-150 disabled:opacity-50 ${listening ? 'border-ink bg-canvas ring-2 ring-ink/30' : 'border-ink/15 bg-paper hover:bg-canvas'}`}
      >
        <Mic aria-hidden size={22} strokeWidth={2} />
        {listening && <span aria-hidden className="absolute end-1 top-1 h-2.5 w-2.5 rounded-full bg-ink ring-1 ring-ink/25" />}
      </button>
      {listening && <span className="text-body-sm font-bold">{t('ai.voiceListening')}</span>}
      {failed && !listening && (
        <span role="status" className="text-body-sm font-semibold text-ink/70">
          {t('ai.voiceFailed')}
        </span>
      )}
    </span>
  )
}

// Honest one-line note shown wherever a mic appears: browser speech
// service may send audio to Google/Apple, we never store it. Meta size
// so it stays one quiet line under search, not a text wall; color
// inherits the surface behind it (ink on the warm hero/canvas).
export function VoiceNote({ className = '' }) {
  const t = useT()
  const supported = useVoiceInputSupported()
  if (!supported) return null
  return <p className={`text-meta font-semibold leading-snug opacity-80 ${className}`}>{t('ai.voiceNote')}</p>
}

function voiceFor(lang) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null
  const base = lang.split('-')[0].toLowerCase()
  return (
    window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang?.toLowerCase().replace('_', '-') === lang.toLowerCase()) ||
    window.speechSynthesis.getVoices().find((voice) => voice.lang?.toLowerCase().split(/[-_]/)[0] === base) ||
    null
  )
}

// Read aloud in the visitor's language, in short chunks (long utterances stall
// on some phones), stopping on toggle, on text change, and on unmount.
export function ListenButton({ text, className = '' }) {
  const t = useT()
  const [supported, setSupported] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const runRef = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    const check = () => setSupported(Boolean(voiceFor(t.code)))
    check()
    window.speechSynthesis.addEventListener?.('voiceschanged', check)
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', check)
  }, [t.code])

  useEffect(
    () => () => {
      runRef.current += 1
      window.speechSynthesis?.cancel()
    },
    [text],
  )

  if (!supported || !text) return null

  function stop() {
    runRef.current += 1
    window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  function speak() {
    if (speaking) return stop()
    const voice = voiceFor(t.code)
    if (!voice) return
    const chunks = text
      .split(/\n\s*\n/)
      .flatMap((paragraph) => paragraph.match(/[^.!?…]+[.!?…]*/g) || [paragraph])
      .map((chunk) => chunk.trim())
      .filter(Boolean)
    const run = ++runRef.current
    setSpeaking(true)
    chunks.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk)
      utterance.voice = voice
      utterance.lang = voice.lang
      utterance.rate = 0.95
      if (index === chunks.length - 1) {
        utterance.onend = () => runRef.current === run && setSpeaking(false)
        utterance.onerror = () => runRef.current === run && setSpeaking(false)
      }
      window.speechSynthesis.speak(utterance)
    })
  }

  return (
    <button
      type="button"
      onClick={speak}
      aria-pressed={speaking}
      className={`chip press no-print ${className}`}
    >
      {speaking ? <Square aria-hidden size={16} strokeWidth={2} /> : <Volume2 aria-hidden size={18} strokeWidth={2} />}
      {speaking ? t('ai.stopListening') : t('ai.listen')}
    </button>
  )
}
