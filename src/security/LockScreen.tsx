import { checkPin } from './pin'
import { PinPad } from './PinPad'
import { useSecurity } from './securityContext'

/** Covers the whole app until the right PIN is entered. */
export function LockScreen() {
  const { lock, storage } = useSecurity()

  const forgot = () => {
    const ok = window.confirm(
      'Reset this device?\n\n' +
        'Without the PIN, the only way in is to erase everything on this device: your data, the PIN and the GitHub token.\n\n' +
        'If you use backup, reconnect it afterwards with a GitHub token and your data comes back. ' +
        'If you don’t, your data is gone for good.',
    )
    if (!ok) return
    resetDevice(storage)
    window.location.reload()
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-page px-4 py-10">
      <PinPad
        title="Bet Tracker"
        subtitle="Enter your PIN"
        onComplete={async (pin) => {
          if (await checkPin(storage, pin)) {
            lock.unlock()
            return null
          }
          return 'Wrong PIN. Try again.'
        }}
        footer={
          <button type="button" onClick={forgot} className="text-sm text-ink-muted underline">
            Forgot PIN?
          </button>
        }
      />
    </div>
  )
}

/** Removes everything the app keeps on this device. */
function resetDevice(storage: { removeItem?: (key: string) => void }) {
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('bet-tracker:'))
    keys.forEach((k) => storage.removeItem?.(k))
  } catch {
    // If storage is blocked there's nothing stored to remove.
  }
}
