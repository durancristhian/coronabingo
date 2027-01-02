import useTranslation from 'next-translate/useTranslation'
import { CSSProperties } from 'react'
import { Toaster } from 'sonner'

// The same margin as the rest of the page.
const OFFSET = '1rem'

/** Where the toasts of `useToast` show: the newest at the bottom, all in full. */
export default function Toasts() {
  const { t } = useTranslation()

  return (
    <Toaster
      customAriaLabel={t('common:toasts')}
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
  )
}
