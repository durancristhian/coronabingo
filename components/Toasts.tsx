import { flushSync } from 'react-dom'
import { ToastContainer } from 'react-toastify'

/**
 * The library works out each change from the list on screen, so of two changes
 * at the same moment one was lost: a closed toast came back for good, or a new
 * one never showed. Here each change is on screen before the next one.
 */
export default class Toasts extends ToastContainer {
  setState(...change: Parameters<ToastContainer['setState']>) {
    flushSync(() => super.setState(...change))
  }
}
