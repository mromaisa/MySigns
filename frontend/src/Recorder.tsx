import { useEffect, useRef, useState } from 'react'
export type Clip = { blob: Blob; duration: number; url: string }
export default function Recorder({ clip, onClip }: { clip: Clip | null; onClip: (c: Clip | null) => void }) {
  const live = useRef<HTMLVideoElement>(null), rec = useRef<MediaRecorder | null>(null)
  const [on, setOn] = useState(false), [error, setError] = useState('')
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop() }
  useEffect(() => () => { stop(); rec.current?.stream.getTracks().forEach(t => t.stop()) }, [])
  async function start() {
    try {
      setError(''); onClip(null)
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      const r = new MediaRecorder(stream), chunks: Blob[] = [], t0 = Date.now()
      r.ondataavailable = e => chunks.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach(t => t.stop()); setOn(false)
        const blob = new Blob(chunks, { type: r.mimeType.split(';')[0] })
        onClip({ blob, duration: (Date.now() - t0) / 1000, url: URL.createObjectURL(blob) })
      }
      rec.current = r; r.start(); setOn(true); live.current!.srcObject = stream
      setTimeout(() => { if (r.state === 'recording') r.stop() }, 15000)
    } catch { setError('Camera unavailable. Allow camera access or choose a file.') }
  }
  function pick(file?: File) {
    if (!file) return
    const url = URL.createObjectURL(file), v = document.createElement('video')
    v.preload = 'metadata'; v.src = url
    v.onloadedmetadata = () => onClip({ blob: file, duration: v.duration, url })
    v.onerror = () => setError('That video cannot be read.')
  }
  return <div className="space-y-2">
    <video ref={live} autoPlay muted playsInline hidden={!on} />
    {clip && <video src={clip.url} controls playsInline />}
    {on && <p className="font-semibold text-red-700">● Recording… stops automatically after 15 seconds</p>}
    <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={on ? stop : start}>{on ? 'Stop recording' : clip ? 'Retake' : 'Record video'}</button>
    <input type="file" className="input mt-3 py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-100 file:px-3 file:py-2 file:font-semibold file:text-brand-800" accept="video/webm,video/mp4" aria-label="Or choose a video" onChange={e => pick(e.target.files?.[0])} />
    {error && <p role="alert" className="mt-2 font-medium text-red-700">{error}</p>}
  </div>
}
