import useTranslation from 'next-translate/useTranslation'
import { CSSProperties, FocusEvent, PointerEvent } from 'react'
import { Toaster } from 'sonner'

// The same margin as the rest of the page.
const OFFSET = '1rem'

/**
 * The library gives the focus back to what had it before a toast, even when
 * the person already moved to a field.
 */
const keepFocus = (event: FocusEvent) => event.stopPropagation()

/**
 * The browser cancels the touch that scrolls a long toast. The library does not
 * listen to that, and would take the next swipe for the same gesture.
 */
const endTouch = ({ pointerId, target }: PointerEvent) =>
  target.dispatchEvent(
    new window.PointerEvent('pointerup', { bubbles: true, pointerId }),
  )

/** Where the toasts of `useToast` show: the newest at the bottom, all in full. */
export default function Toasts() {
  const { t } = useTranslation()

  return (
    <div onFocusCapture={keepFocus} onPointerCancel={endTouch}>
      <Toaster
        customAriaLabel={t('common:toasts')}
        // `useToast` closes them.
        duration={Infinity}
        expand
        gap={8}
        // Its shortcut types a character in the text fields of a Mac.
        hotkey={[]}
        mobileOffset={OFFSET}
        offset={OFFSET}
        position="bottom-left"
        style={{ '--width': '24rem', fontFamily: 'inherit' } as CSSProperties}
        // Downwards is also how the long ones scroll.
        swipeDirections={['left', 'right']}
        toastOptions={{ className: 'cb-toast' }}
        // By default, a fourth one would hide the oldest.
        visibleToasts={20}
      />
    </div>
  )
}
