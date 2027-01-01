'use client'

import { useState } from 'react'

/** Copy buttons for chasing a customer about a missing or wrong address. */
export default function AddressRequestCopy({ email, message }: { email?: string | null; message: string }) {
  const [copied, setCopied] = useState<'email' | 'message' | null>(null)
  const [failed, setFailed] = useState(false)

  const copy = async (what: 'email' | 'message', text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setFailed(false)
      setCopied(what)
      setTimeout(() => setCopied((c) => (c === what ? null : c)), 2500)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div style={{ marginTop: 12 }}>
      <div
        style={{
          background: '#fff',
          color: '#333',
          border: '1px solid #f0c9c5',
          borderRadius: 8,
          padding: 12,
          fontSize: 14,
          lineHeight: 1.5,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          userSelect: 'text',
        }}
      >
        {message}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {email && (
          <button type="button" className="segment-pill" onClick={() => copy('email', email)}>
            {copied === 'email' ? 'Copied ✓' : 'Copy email address'}
          </button>
        )}
        <button type="button" className="segment-pill" onClick={() => copy('message', message)}>
          {copied === 'message' ? 'Copied ✓' : 'Copy message'}
        </button>
      </div>
      {failed && <div style={{ marginTop: 8, fontSize: 14 }}>Couldn&apos;t copy. Press and hold the text to copy it.</div>}
    </div>
  )
}
