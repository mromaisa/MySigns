import { FormEvent, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { api } from './lib'
import { parseInvite } from './invite'
import { Alert, Button, Field } from './ui'

export default function Connect({ onConnected }: { onConnected: (childId: string) => void }) {
  const [value, setValue] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const [scanning, setScanning] = useState(false), [scanErr, setScanErr] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null), connectRef = useRef<(raw: string) => void>(() => {})

  async function connect(raw: string) {
    const token = parseInvite(raw)
    if (!token) { setErr('Paste the full invitation link or enter the invitation code.'); return }
    setBusy(true); setErr('')
    try {
      const r = await api<{ child_id: string }>('/invitations/accept', 'POST', { token })
      setValue('')
      onConnected(r.child_id)
    } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  connectRef.current = connect

  useEffect(() => {
    if (!scanning) return
    let cancelled = false, stream: MediaStream | null = null, raf = 0
    const video = videoRef.current, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanErr('Camera scanning is not available in this browser. Paste the link or enter the code instead.')
      setScanning(false)
      return
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then(s => {
      if (cancelled) { s.getTracks().forEach(t => t.stop()); return }
      stream = s
      if (!video) { s.getTracks().forEach(t => t.stop()); return }
      video.srcObject = s
      return video.play()
    }).then(() => {
      const tick = () => {
        if (cancelled || !video) return
        if (video.readyState >= video.HAVE_ENOUGH_DATA && ctx && video.videoWidth) {
          const scale = Math.min(1, 640 / video.videoWidth)
          canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale)
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height), found = jsQR(img.data, img.width, img.height)
          if (found?.data) { cancelled = true; setScanning(false); connectRef.current(found.data); return }
        }
        raf = requestAnimationFrame(tick)
      }
      if (!cancelled) tick()
    }).catch((x: any) => {
      if (cancelled) return
      setScanErr(x?.name === 'NotAllowedError' || x?.name === 'SecurityError' ? 'Camera permission was denied or HTTPS is required. Paste the link or enter the code instead.' : 'Camera is unavailable. Paste the link or enter the code instead.')
      setScanning(false)
    })
    return () => {
      cancelled = true
      if (raf) cancelAnimationFrame(raf)
      if (stream) stream.getTracks().forEach(t => t.stop())
      if (video) video.srcObject = null
    }
  }, [scanning])

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); connect(value)
  }

  return <section className="space-y-6">
    <div><h1>Connect</h1><p className="text-muted">Enter the invitation code or link a parent shared, or scan their QR code.</p></div>
    {err && <Alert kind="error">{err}</Alert>}
    <form onSubmit={submit} className="card space-y-3">
      <Field label="Invitation link or code"><input className="input font-mono" name="invite" value={value} onChange={e => setValue(e.target.value)}
        placeholder="ABCD-EFGH-JKLM or https://…/#invite=…" autoComplete="off" autoCapitalize="characters" spellCheck={false} /></Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={busy}>Connect child</Button>
        <Button type="button" variant="secondary" disabled={scanning} onClick={() => { setScanErr(''); setScanning(true) }}>Scan QR code</Button>
      </div>
    </form>
    {scanErr && <Alert kind="error">{scanErr}</Alert>}
    {scanning && <div className="card space-y-3">
      <video ref={videoRef} muted playsInline aria-label="QR scanner camera" className="max-h-72 w-full rounded-xl bg-black object-cover" />
      <Button variant="secondary" onClick={() => setScanning(false)}>Stop scanning</Button>
    </div>}
    <p className="text-sm text-muted">Invitation codes work once and expire after 48 hours. Once connected, the child appears in your child list.</p>
  </section>
}
