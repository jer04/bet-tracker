import { useState } from 'react'
import { checkPin, hasPin, removePin, setPin } from '../../security/pin'
import { PinPad } from '../../security/PinPad'
import { useSecurity } from '../../security/securityContext'
import { Button, Section } from '../../ui/controls'

type Flow =
  | { step: 'idle' }
  | { step: 'current'; then: 'change' | 'off' }
  | { step: 'new' }
  | { step: 'confirm'; first: string }

export function SecuritySection() {
  const { lock, storage } = useSecurity()
  const [enabled, setEnabled] = useState(() => hasPin(storage))
  const [flow, setFlow] = useState<Flow>({ step: 'idle' })
  const [notice, setNotice] = useState<string | null>(null)
  const done = (message: string) => {
    setFlow({ step: 'idle' })
    setNotice(message)
  }

  if (flow.step !== 'idle') {
    const cancel = (
      <Button variant="ghost" onClick={() => setFlow({ step: 'idle' })}>
        Cancel
      </Button>
    )
    return (
      <Section title="Security">
        <div className="rounded-xl border border-line bg-surface py-6">
          {flow.step === 'current' && (
            <PinPad
              key="current"
              title="Enter your current PIN"
              footer={cancel}
              onComplete={async (pin) => {
                if (!(await checkPin(storage, pin))) return 'Wrong PIN.'
                if (flow.then === 'change') {
                  setFlow({ step: 'new' })
                } else {
                  removePin(storage)
                  lock.setEnabled(false)
                  setEnabled(false)
                  done('PIN turned off.')
                }
                return null
              }}
            />
          )}
          {flow.step === 'new' && (
            <PinPad
              key="new"
              title="Choose a 4-digit PIN"
              subtitle="There’s no way to recover it. Forgetting it means resetting this device."
              footer={cancel}
              onComplete={(pin) => {
                setFlow({ step: 'confirm', first: pin })
                return null
              }}
            />
          )}
          {flow.step === 'confirm' && (
            <PinPad
              key="confirm"
              title="Enter it again"
              footer={cancel}
              onComplete={async (pin) => {
                if (pin !== flow.first) {
                  setFlow({ step: 'new' })
                  setNotice('The PINs didn’t match. Try again.')
                  return null
                }
                await setPin(storage, pin)
                lock.setEnabled(true)
                setEnabled(true)
                done(enabled ? 'PIN changed.' : 'PIN set. The app will ask for it when it opens.')
                return null
              }}
            />
          )}
          {flow.step === 'new' && notice && <p className="mt-2 text-center text-sm text-red-600 dark:text-red-400">{notice}</p>}
        </div>
      </Section>
    )
  }

  return (
    <Section title="Security">
      <div className="rounded-xl border border-line bg-surface p-3">
        <p className="font-medium">PIN lock: {enabled ? 'On' : 'Off'}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {enabled
            ? 'Asked for when the app opens, and after 5 minutes away.'
            : 'Ask for a 4-digit PIN when the app opens. It keeps casual eyes out; it doesn’t encrypt your data.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {enabled ? (
            <>
              <Button onClick={() => (setNotice(null), setFlow({ step: 'current', then: 'change' }))}>Change PIN</Button>
              <Button variant="danger" onClick={() => (setNotice(null), setFlow({ step: 'current', then: 'off' }))}>
                Turn off
              </Button>
            </>
          ) : (
            <Button onClick={() => (setNotice(null), setFlow({ step: 'new' }))}>Set a PIN</Button>
          )}
        </div>
        {notice && (
          <p role="status" className="mt-3 text-sm text-ink-muted">
            {notice}
          </p>
        )}
      </div>
    </Section>
  )
}
