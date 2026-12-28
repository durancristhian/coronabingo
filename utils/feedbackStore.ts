import { useSyncExternalStore } from 'react'

export type FeedbackStatus = 'idle' | 'sending' | 'sent' | 'error'

interface FeedbackState {
  status: FeedbackStatus
  text: string
}

const STORAGE_KEY = 'feedback-draft'
const serverState: FeedbackState = { status: 'idle', text: '' }

let state: FeedbackState | undefined
const listeners = new Set<() => void>()

const readDraft = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

// The draft lives outside the pages and in the browser, so neither navigation
// nor a reload can lose it. Only a confirmed delivery clears it.
export const getFeedback = () =>
  state || (state = { status: 'idle', text: readDraft() })

export const setFeedback = (changes: Partial<FeedbackState>) => {
  state = { ...getFeedback(), ...changes }
  try {
    if (state.text) window.localStorage.setItem(STORAGE_KEY, state.text)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Blocked storage: the draft still survives navigation in memory.
  }
  listeners.forEach(listener => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useFeedback = () =>
  useSyncExternalStore(subscribe, getFeedback, () => serverState)

// Room where someone was writing before the game started. It outlives the page
// because starting a game can also change pages.
let writingInRoom: string | undefined

export const markWriting = (roomId?: string) => {
  writingInRoom = roomId
}

export const takeWriting = (roomId: string) => {
  const wasWriting = writingInRoom === roomId
  writingInRoom = undefined
  return wasWriting
}
