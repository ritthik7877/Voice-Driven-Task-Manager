import { useCallback } from 'react'

export function useSpeechSynthesis() {
  const speak = useCallback((message: string, muted: boolean) => {
    if (muted || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(message)
    utterance.rate = 1
    window.speechSynthesis.speak(utterance)
  }, [])

  return { speak, supported: typeof window !== 'undefined' && 'speechSynthesis' in window }
}
