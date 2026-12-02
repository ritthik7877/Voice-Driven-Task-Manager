import { useCallback, useEffect, useRef, useState } from 'react'

interface RecognitionResult {
  isFinal: boolean
  0: { transcript: string }
}

interface RecognitionEvent {
  resultIndex: number
  results: ArrayLike<RecognitionResult>
}

interface RecognitionErrorEvent {
  error: string
}

interface RecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

type RecognitionConstructor = new () => RecognitionInstance
type SpeechWindow = Window & {
  SpeechRecognition?: RecognitionConstructor
  webkitSpeechRecognition?: RecognitionConstructor
}

const errorMessages: Record<string, string> = {
  'not-allowed': 'Microphone access was denied. Allow microphone access in your browser settings, or use text commands.',
  'service-not-allowed': 'Speech recognition is blocked by your browser. You can still use text commands.',
  'no-speech': 'I didn’t hear anything. Try again, or enter a command below.',
  network: 'Speech recognition needs a network connection. You can still use text commands.',
  'audio-capture': 'No microphone was found. Connect a microphone or use text commands.',
}

export function useSpeechRecognition(onFinal: (transcript: string) => void) {
  const callbackRef = useRef(onFinal)
  const recognitionRef = useRef<RecognitionInstance | null>(null)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    callbackRef.current = onFinal
  }, [onFinal])

  useEffect(() => {
    const speechWindow = window as SpeechWindow
    const Constructor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Constructor) return
    const recognition = new Constructor()
    recognition.continuous = false
    recognition.interimResults = true
    recognition.lang = navigator.language || 'en-US'
    recognition.onresult = (event) => {
      let interim = ''
      let finalText = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) finalText += result[0].transcript
        else interim += result[0].transcript
      }
      setTranscript(finalText || interim)
      if (finalText.trim()) callbackRef.current(finalText.trim())
    }
    recognition.onerror = (event) => {
      setError(errorMessages[event.error] ?? 'Speech recognition ran into a problem. Please try again or use text commands.')
      setListening(false)
    }
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    return () => {
      recognition.stop()
      recognitionRef.current = null
    }
  }, [])

  const start = useCallback(() => {
    if (!recognitionRef.current || listening) return
    setError('')
    setTranscript('')
    try {
      recognitionRef.current.start()
      setListening(true)
    } catch {
      setError('The microphone could not start. Please try again or use text commands.')
      setListening(false)
    }
  }, [listening])

  const stop = useCallback(() => recognitionRef.current?.stop(), [])
  const clearError = useCallback(() => setError(''), [])
  const speechWindow = typeof window === 'undefined' ? undefined : window as SpeechWindow
  const supported = Boolean(speechWindow?.SpeechRecognition ?? speechWindow?.webkitSpeechRecognition)

  return { supported, listening, transcript, error, start, stop, clearError }
}
