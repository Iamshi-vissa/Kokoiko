'use client'
import { useEffect, useState } from 'react'

/** Android PWA share target: Instagram > Share > Kokoiko lands here with ?title&text&url. */
export default function Share() {
  const [msg, setMsg] = useState('Saving…')
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const raw = [q.get('url'), q.get('text'), q.get('title')].join(' ')
    const token = localStorage.getItem('kokoiko_token')   // set once in Settings
    if (!token) return setMsg('Add your Kokoiko token in Settings first.')
    fetch('/api/ingest', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ text: raw }) })
      .then(async r => setMsg(r.ok ? 'Saved. Finding the place…' : (await r.json()).error ?? 'Could not save'))
      .catch(() => setMsg('No connection. Try again.'))
  }, [])
  return <main role="status" aria-live="polite" style={{ padding: 32, font: '700 24px system-ui' }}>{msg}</main>
}
