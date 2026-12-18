import type { DemoMedia } from './types'

const DB_NAME = 'my-signs-demo-media'
const STORE = 'videos'
const SAMPLE_ID = '__sample__'

let generation = 0
let samplePromise: Promise<string | null> | null = null
const urls = new Map<string, string>()
const pending = new Map<string, Promise<string | null>>()

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise(resolve => {
    try {
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function writeBlob(id: string, blob: Blob): Promise<boolean> {
  const db = await openDb()
  if (!db) return false
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(blob, id)
      tx.oncomplete = () => { db.close(); resolve(true) }
      tx.onerror = () => { db.close(); resolve(false) }
      tx.onabort = () => { db.close(); resolve(false) }
    } catch {
      db.close()
      resolve(false)
    }
  })
}

async function readBlob(id: string): Promise<Blob | null> {
  const db = await openDb()
  if (!db) return null
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, 'readonly')
      const request = tx.objectStore(STORE).get(id)
      request.onsuccess = () => {
        const value = request.result
        resolve(value instanceof Blob ? value : null)
      }
      request.onerror = () => resolve(null)
      tx.oncomplete = () => db.close()
      tx.onerror = () => { db.close(); resolve(null) }
      tx.onabort = () => { db.close(); resolve(null) }
    } catch {
      db.close()
      resolve(null)
    }
  })
}

async function deleteBlob(id: string): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(id)
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); resolve() }
    } catch {
      db.close()
      resolve()
    }
  })
}

async function clearBlobs(): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).clear()
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); resolve() }
    } catch {
      db.close()
      resolve()
    }
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function paintSample(ctx: CanvasRenderingContext2D, elapsed: number) {
  const total = 1800
  const progress = Math.min(elapsed / total, 1)
  const bob = Math.sin(progress * Math.PI * 2) * 10
  const bg = ctx.createLinearGradient(0, 0, 640, 360)
  bg.addColorStop(0, '#223d30')
  bg.addColorStop(1, '#2f5241')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 640, 360)

  for (let i = 0; i < 3; i++) {
    const phase = (progress + i * 0.18) % 1
    ctx.beginPath()
    ctx.arc(520 - i * 42, 86 + i * 18, 18 + phase * 28, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(220, 235, 227, ${0.35 - phase * 0.25})`
    ctx.lineWidth = 3
    ctx.stroke()
  }

  ctx.save()
  ctx.translate(0, bob)
  ctx.fillStyle = '#dcebe3'
  roundRect(ctx, 282, 236, 76, 104, 30)
  ctx.fill()
  roundRect(ctx, 242, 132, 156, 134, 46)
  ctx.fill()
  roundRect(ctx, 246, 82, 30, 78, 15)
  ctx.fill()
  roundRect(ctx, 285, 64, 30, 92, 15)
  ctx.fill()
  roundRect(ctx, 324, 68, 30, 88, 15)
  ctx.fill()
  roundRect(ctx, 363, 88, 30, 72, 15)
  ctx.fill()
  ctx.save()
  ctx.translate(242, 190)
  ctx.rotate(-0.55)
  roundRect(ctx, -6, -18, 32, 72, 16)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = 'rgba(47, 82, 65, 0.22)'
  roundRect(ctx, 262, 164, 116, 80, 30)
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = '#dcebe3'
  ctx.font = '700 26px system-ui, sans-serif'
  ctx.fillText('My Signs', 36, 52)
  ctx.font = '500 15px system-ui, sans-serif'
  ctx.fillStyle = 'rgba(220, 235, 227, 0.72)'
  ctx.fillText('Sample home-sign clip', 36, 76)

  ctx.fillStyle = 'rgba(220, 235, 227, 0.22)'
  roundRect(ctx, 36, 320, 568, 8, 4)
  ctx.fill()
  ctx.fillStyle = '#dcebe3'
  roundRect(ctx, 36, 320, Math.max(12, 568 * progress), 8, 4)
  ctx.fill()
}

async function generateSampleClip(): Promise<Blob | null> {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  const capture = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream
  if (!ctx || !capture) return null

  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type))
  let stream: MediaStream
  try {
    stream = capture.call(canvas, 24)
  } catch {
    return null
  }

  return new Promise(resolve => {
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 600000 } : undefined)
    } catch {
      stream.getTracks().forEach(track => track.stop())
      resolve(null)
      return
    }

    const chunks: Blob[] = []
    let frame = 0
    let timeout = 0
    let finished = false

    const cleanup = () => {
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      stream.getTracks().forEach(track => track.stop())
    }
    const finish = (blob: Blob | null) => {
      if (finished) return
      finished = true
      cleanup()
      resolve(blob)
    }

    recorder.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data) }
    recorder.onerror = () => finish(null)
    recorder.onstop = () => finish(chunks.length ? new Blob(chunks, { type: recorder.mimeType || 'video/webm' }) : null)

    const started = performance.now()
    const draw = () => {
      const elapsed = performance.now() - started
      paintSample(ctx, elapsed)
      if (elapsed < 1800 && recorder.state === 'recording') frame = requestAnimationFrame(draw)
    }

    try {
      recorder.start(100)
      paintSample(ctx, 0)
      frame = requestAnimationFrame(draw)
      timeout = window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 1900)
    } catch {
      finish(null)
    }
  })
}

export async function saveUpload(id: string, blob: Blob): Promise<boolean> {
  const token = generation
  const old = urls.get(id)
  if (old) URL.revokeObjectURL(old)
  urls.set(id, URL.createObjectURL(blob))
  const stored = await writeBlob(id, blob)
  if (token !== generation) return false
  return stored
}

export function getMediaUrl(media: DemoMedia): Promise<string | null> {
  if (media.kind === 'sample') {
    if (samplePromise) return samplePromise
    const token = generation
    const promise = generateSampleClip().then(blob => {
      if (!blob || token !== generation) return null
      const url = URL.createObjectURL(blob)
      urls.set(SAMPLE_ID, url)
      return url
    }).catch(() => null).then(url => {
      if (!url && samplePromise === promise) samplePromise = null
      return url
    })
    samplePromise = promise
    return promise
  }

  const existing = urls.get(media.id)
  if (existing) return Promise.resolve(existing)
  const inflight = pending.get(media.id)
  if (inflight) return inflight
  const token = generation
  const promise = readBlob(media.id).then(blob => {
    if (!blob || token !== generation) return null
    const url = URL.createObjectURL(blob)
    urls.set(media.id, url)
    return url
  }).catch(() => null).finally(() => pending.delete(media.id))
  pending.set(media.id, promise)
  return promise
}

export async function removeUpload(id: string): Promise<void> {
  const url = urls.get(id)
  if (url) URL.revokeObjectURL(url)
  urls.delete(id)
  pending.delete(id)
  await deleteBlob(id)
}

export async function resetMedia(): Promise<void> {
  generation += 1
  samplePromise = null
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
  pending.clear()
  await clearBlobs()
}
