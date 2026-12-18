import { FormEvent, useEffect, useRef, useState } from 'react'
import { FEATURES, Sign } from './lib'
import Recorder, { Clip } from './Recorder'
import {
  createSign,
  deleteSign,
  getSignMediaUrl,
  searchSigns,
  submitSuggestion,
  updateSign,
  useDemoRevision,
} from './demo/store'
import type { DemoFilters } from './demo/types'
import { Alert, Badge, Button, Empty, Field, Loading, Spinner, cx } from './ui'

const words = (s: string) => s.replace(/_/g, ' ')
const Chip = ({ name, value, on }: { name: string; value: string; on?: boolean }) =>
  <label className="chip"><input type="checkbox" name={name} value={value} defaultChecked={on} />{words(value)}</label>

function SignForm({ sign, childId, done }: { sign?: Sign; childId: string; done: (message?: string) => void }) {
  const [clip, setClip] = useState<Clip | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget), s = (k: string) => String(f.get(k) ?? '')
    const data = {
      meaning: s('meaning'),
      category: s('category').trim(),
      context: s('context'),
      aliases: s('aliases').split(','),
      status: s('status') || 'active',
      features: Object.fromEntries(Object.keys(FEATURES).map(g => [g, f.getAll(g).map(String)])),
    }
    setBusy(true); setErr('')
    try {
      if (sign) {
        await updateSign(sign.id, data)
        done('Sign updated. The new details are now in the library.')
      } else {
        if (!clip) throw new Error('Record or choose a video first.')
        const result = await createSign(childId, data, { blob: clip.blob, duration: clip.duration })
        done(result.videoPersisted
          ? 'Sign added. The video preview is saved locally in this browser for the demo.'
          : 'Sign added. This browser could not keep the video for refreshes, so its preview works for this session only.')
      }
    } catch (error: any) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }
  return <form onSubmit={save} className="space-y-4">
    <h3>{sign ? 'Edit sign' : 'New sign'}</h3>
    {!sign && <section className="space-y-2">
      <h4 className="font-semibold">1. Sign video</h4>
      <Recorder clip={clip} onClip={setClip} />
      <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-muted">Demo only: the video stays in this browser as a local preview. It is not uploaded to a server or stored permanently.</p>
    </section>}
    <h4 className="font-semibold">{sign ? '' : '2. '}Meaning &amp; context</h4>
    <Field label="Meaning"><input className="input" name="meaning" required maxLength={100} defaultValue={sign?.meaning} /></Field>
    <Field label="Category (for example Food)"><input className="input" name="category" required maxLength={50} defaultValue={sign?.category} /></Field>
    <Field label="Context (optional)"><textarea className="input" name="context" maxLength={500} defaultValue={sign?.context} /></Field>
    <Field label="Other words, separated by commas (optional)"><input className="input" name="aliases" defaultValue={sign?.aliases.join(', ')} /></Field>
    <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer py-2 font-semibold">Gesture details (optional)</summary>
      {Object.entries(FEATURES).map(([g, vs]) => <fieldset key={g} className="mt-3"><legend className="mb-2 text-sm font-semibold capitalize">{g}</legend>
        <div className="flex flex-wrap gap-2">{vs.map(v => <Chip key={v} name={g} value={v} on={sign?.features[g]?.includes(v)} />)}</div></fieldset>)}
    </details>
    {sign && <Field label="Status"><select className="input" name="status" defaultValue={sign.status}><option value="active">Active</option><option value="retired">Retired (hidden from teachers)</option></select></Field>}
    {err && <Alert kind="error">{err}</Alert>}
    <Button type="submit" busy={busy} className="w-full sm:w-auto">{busy ? 'Saving…' : 'Save sign'}</Button>
  </form>
}

function Player({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null), [speed, setSpeed] = useState(1), [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [src])
  useEffect(() => { if (ref.current) ref.current.playbackRate = speed }, [speed, src])
  if (bad) return <Alert kind="error">The video preview could not be played in this browser.</Alert>
  return <div className="space-y-2">
    <video ref={ref} src={src} controls playsInline className="aspect-video w-full bg-black object-contain" aria-label="Sign video"
      onError={() => setBad(true)} onLoadedData={() => { if (ref.current) ref.current.playbackRate = speed }} />
    <div role="group" aria-label="Playback speed" className="flex items-center gap-2"><span className="text-sm text-muted">Speed</span>
      {[[0.5, 'Slow'], [1, 'Normal']].map(([r, t]) => <Button key={r} type="button" variant="secondary" className="min-h-11" aria-pressed={speed === r} onClick={() => setSpeed(r as number)}>{t}</Button>)}</div>
  </div>
}

function Detail({ sign, childId, guardian, done }: { sign: Sign; childId: string; guardian: boolean; done: (message?: string) => void }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  const [note, setNote] = useState<{ kind: 'error' | 'success' | 'info'; text: string } | null>(null)
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    setUrl(undefined); setNote(null); setConfirm(false)
    getSignMediaUrl(sign.id)
      .then(result => { if (active) setUrl(result) })
      .catch(() => { if (active) setUrl(null) })
    return () => { active = false }
  }, [sign.id])
  async function suggest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    setBusy(true); setNote(null)
    try {
      await submitSuggestion(sign.id, {
        meaning: String(data.get('meaning') ?? ''),
        context: String(data.get('context') ?? ''),
        note: String(data.get('note') ?? ''),
      })
      form.reset()
      setNote({ kind: 'success', text: 'Suggestion sent to the parent for approval. Track its status in My suggestions.' })
    } catch (error: any) {
      setNote({ kind: 'error', text: error.message })
    } finally {
      setBusy(false)
    }
  }
  const feats = Object.entries(sign.features).flatMap(([g, v]) => v.filter(x => x !== 'unknown').map(x => `${g}: ${words(x)}`))
  return <div className="space-y-4">
    <Button type="button" variant="ghost" onClick={() => done()}>← Back to sign library</Button>
    <div><h2 className="text-3xl">{sign.meaning}</h2><div className="mt-2 flex flex-wrap gap-2"><Badge>{sign.category}</Badge>{sign.status === 'retired' && <Badge warn>Retired</Badge>}</div></div>
    <section className="card space-y-2">
      <h3>Sign video</h3>
      {url === undefined ? <Loading text="Preparing video preview…" />
        : url ? <Player src={url} />
        : <Alert kind="info">The video preview for this sign is not available in this browser. You can still edit the sign’s details or add another sign with a video.</Alert>}
    </section>
    {note && <Alert kind={note.kind}>{note.text}</Alert>}
    {sign.context && <section className="card"><h3>Context</h3><p className="mt-1">{sign.context}</p></section>}
    {sign.aliases.length > 0 && <p className="text-muted">Also: {sign.aliases.join(', ')}</p>}
    {feats.length > 0 && <div className="flex flex-wrap gap-2">{feats.map(f => <Badge key={f}>{f}</Badge>)}</div>}
    {guardian ? <>
      <details className="card"><summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">Edit this sign</summary><div className="mt-3 border-t border-line pt-4"><SignForm sign={sign} childId={childId} done={done} /></div></details>
      <Button type="button" variant="danger" busy={busy} onClick={async () => {
        if (!confirm) return setConfirm(true)
        setBusy(true)
        try { await deleteSign(sign.id); done('Sign deleted from the demo library.') }
        catch (error: any) { setNote({ kind: 'error', text: error.message }); setBusy(false) }
      }}>{confirm ? 'Click again to delete this sign' : 'Delete sign'}</Button>
    </> : <form onSubmit={suggest} className="card space-y-3"><h3>Suggest a clarification</h3>
      <p className="text-sm text-muted">The parent reviews every suggestion before anything changes. Approved edits update the sign in the library; rejected ones leave it unchanged.</p>
      <Field label="Suggested meaning"><input className="input" name="meaning" maxLength={100} /></Field>
      <Field label="Suggested context"><textarea className="input" name="context" maxLength={500} /></Field>
      <Field label="Note to the parent (optional)"><input className="input" name="note" maxLength={500} /></Field>
      <Button type="submit" busy={busy}>Send suggestion</Button></form>}
  </div>
}

const MODES = [['meaning', 'Meaning'], ['category', 'Category'], ['gesture', 'Gesture']]

function SignCard({ sign, onOpen }: { sign: Sign; onOpen: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let active = true
    setUrl(undefined)
    getSignMediaUrl(sign.id)
      .then(result => { if (active) setUrl(result) })
      .catch(() => { if (active) setUrl(null) })
    return () => { active = false; ref.current?.pause() }
  }, [sign.id])
  const start = () => {
    const video = ref.current
    if (!video) return
    video.muted = true
    void video.play().catch(() => {})
  }
  const stop = () => {
    const video = ref.current
    if (!video) return
    video.pause(); video.currentTime = 0
  }
  return <button type="button" onClick={onOpen} onMouseEnter={start} onMouseLeave={stop} onFocus={start} onBlur={stop}
    aria-label={`Open ${sign.meaning}`} className="card group flex flex-col overflow-hidden p-0 text-left transition-colors hover:border-brand-600">
    <span aria-hidden className="relative block aspect-video w-full overflow-hidden bg-brand-100">
      {url && <video ref={ref} src={`${url}#t=0.001`} preload="metadata" muted playsInline aria-hidden="true" tabIndex={-1}
        className="pointer-events-none absolute inset-0 size-full rounded-none bg-brand-100 object-cover" />}
      {url === undefined && <span className="absolute inset-0 grid place-items-center text-brand-700"><Spinner /></span>}
      {url === null && <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[radial-gradient(circle_at_30%_20%,_#dcebe3,_#c7dfd2)] px-4 text-center text-brand-800">
        <span className="grid size-11 place-items-center rounded-xl bg-brand-700 font-bold text-white">MS</span>
        <span className="text-xs font-semibold">Preview unavailable</span>
      </span>}
      {url && <span className="absolute bottom-2 right-2 grid size-10 place-items-center rounded-full bg-white text-brand-800 shadow-sm transition-opacity duration-200 group-hover:opacity-0 group-focus-visible:opacity-0">▶</span>}
    </span>
    <span className="block space-y-1 p-4"><span className="block text-lg font-bold">{sign.meaning}</span>
      <span className="flex flex-wrap gap-2"><Badge>{sign.category}</Badge>{sign.status === 'retired' && <Badge warn>Retired</Badge>}</span>
      {sign.context && <span className="block text-sm text-muted line-clamp-2">{sign.context}</span>}
      <span className="block pt-1 text-sm font-semibold text-brand-700">View details →</span></span></button>
}

function filtersFromQuery(query: string): DemoFilters {
  const params = new URLSearchParams(query)
  return {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    exact: params.get('exact') === 'true',
    body: params.getAll('body'),
    hand: params.getAll('hand'),
    movement: params.getAll('movement'),
    orientation: params.getAll('orientation'),
  }
}

export default function Signs({ childId, guardian, refresh = 0, addSignal = 0 }: { childId: string; guardian: boolean; refresh?: number; addSignal?: number }) {
  const [signs, setSigns] = useState<Sign[] | null>(null), [open, setOpen] = useState<Sign | null>(null)
  const [adding, setAdding] = useState(false), [mode, setMode] = useState('meaning'), [query, setQuery] = useState('')
  const [cats, setCats] = useState<string[]>([]), [cat, setCat] = useState(''), [error, setError] = useState('')
  const [note, setNote] = useState<{ kind: 'error' | 'success' | 'info'; text: string } | null>(null)
  const revision = useDemoRevision()
  const role = guardian ? 'parent' : 'teacher'

  const load = () => {
    setError('')
    try {
      const results = searchSigns(childId, role, filtersFromQuery(query))
      setSigns(results)
      if (!query) setCats([...new Set(results.map(sign => sign.category))].sort((a, b) => a.localeCompare(b)))
    } catch (error: any) {
      setSigns([]); setError(error.message)
    }
  }

  useEffect(() => { load() }, [childId, guardian, query, refresh, revision])
  useEffect(() => { if (addSignal) { setOpen(null); setAdding(true) } }, [addSignal])

  const done = (message?: string) => {
    setOpen(null); setAdding(false)
    if (message) setNote({ kind: 'success', text: message })
    load()
  }
  if (open) return <Detail sign={open} childId={childId} guardian={guardian} done={done} />

  const filter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setNote(null)
    setQuery(new URLSearchParams([...new FormData(e.currentTarget)] as [string, string][]).toString())
  }
  const toggleAdd = () => { setNote(null); setAdding(!adding) }

  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2>Sign library</h2><p className="mt-0.5 text-sm text-muted">{guardian ? 'Browse, search, add, edit, or remove signs for this child.' : 'Browse and search the signs shared by the parent.'}</p></div>
      {guardian && <Button type="button" onClick={toggleAdd}>{adding ? 'Cancel' : '+ Add sign'}</Button>}
    </div>
    {note && <Alert kind={note.kind}>{note.text}</Alert>}
    {adding && <div className="card"><SignForm childId={childId} done={done} /></div>}
    <div role="tablist" aria-label="How to search" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1">
      {MODES.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => { setMode(k); setCat(''); setQuery(''); setNote(null) }}
        className={cx('min-h-11 rounded-lg text-sm font-semibold', mode === k ? 'bg-white text-brand-800 shadow' : 'text-muted')}>{t}</button>)}
    </div>
    {mode === 'meaning' && <form onSubmit={filter} className="flex items-end gap-2"><div className="flex-1"><Field label="Word or meaning"><input className="input" name="q" placeholder="Try “more” or “water”" /></Field></div><Button type="submit">Search</Button></form>}
    {mode === 'category' && <div className="flex flex-wrap gap-2" role="group" aria-label="Categories">
      {['', ...cats].map(c => <Button key={c} type="button" variant="secondary" className="min-h-11 rounded-full px-4 text-sm" aria-pressed={cat === c}
        onClick={() => { setCat(c); setNote(null); setQuery(c ? new URLSearchParams({ category: c }).toString() : '') }}>{c || 'All'}</Button>)}</div>}
    {mode === 'gesture' && <form onSubmit={filter} className="card space-y-3">
      <p className="text-sm text-muted">Describe what you saw. Results are a shortlist to check, not a translation.</p>
      {Object.entries(FEATURES).map(([g, vs]) => <fieldset key={g}><legend className="mb-2 text-sm font-semibold capitalize">{g}</legend>
        <div className="flex flex-wrap gap-2">{vs.filter(v => v !== 'unknown').map(v => <Chip key={v} name={g} value={v} />)}</div></fieldset>)}
      <label className="chip"><input type="checkbox" name="exact" value="true" />Exact matches only</label>
      <div><Button type="submit">Show shortlist</Button></div></form>}
    {error && <Alert kind="error">{error} <button type="button" className="underline" onClick={() => load()}>Retry</button></Alert>}
    {!signs ? <Loading /> : <>
      {!error && <p aria-live="polite" className="text-sm text-muted">{signs.length} {signs.length === 1 ? 'sign' : 'signs'}{query ? ' found' : ''}</p>}
      {!signs.length && !error && (signs.length === 0 && guardian && !query
        ? <Empty title="No signs yet">Tap “Add sign” to add the first sign for this child.</Empty>
        : guardian
          ? <Empty title="No signs found">Try a different word, choose another category, or select fewer gesture details.</Empty>
          : <Empty title={query ? 'No signs found' : 'No shared signs yet'}>Try a different word, choose another category, or select fewer gesture details.</Empty>)}
      <div className="grid gap-4 sm:grid-cols-2">{signs.map(sign => <SignCard key={sign.id} sign={sign} onOpen={() => { setNote(null); setOpen(sign) }} />)}</div>
    </>}
  </section>
}
