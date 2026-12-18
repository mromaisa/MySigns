import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { api, upload, FEATURES, Sign } from './lib'
import Recorder, { Clip } from './Recorder'
import { Alert, Badge, Button, Empty, Field, Loading, Spinner, cx } from './ui'

const words = (s: string) => s.replace(/_/g, ' ')
const Chip = ({ name, value, on }: { name: string; value: string; on?: boolean }) =>
  <label className="chip"><input type="checkbox" name={name} value={value} defaultChecked={on} />{words(value)}</label>

function SignForm({ sign, childId, done }: { sign?: Sign; childId: string; done: () => void }) {
  const [clip, setClip] = useState<Clip | null>(null), [err, setErr] = useState(''), [pct, setPct] = useState(0), [busy, setBusy] = useState(false)
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget), s = (k: string) => String(f.get(k) ?? '')
    const data = { meaning: s('meaning'), category: s('category').trim(), context: s('context'), aliases: s('aliases').split(','), status: s('status') || 'active',
      features: Object.fromEntries(Object.keys(FEATURES).map(g => [g, f.getAll(g)])) }
    setBusy(true); setErr(''); setPct(0)
    try {
      if (sign) await api(`/signs/${sign.id}`, 'PATCH', data)
      else {
        if (!clip) throw new Error('Record or choose a video first.')
        const body = new FormData()
        body.append('data', JSON.stringify(data)); body.append('duration', String(clip.duration)); body.append('video', clip.blob, 'sign')
        await upload(`/children/${childId}/signs`, body, setPct)
      }
      done()
    } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  return <form onSubmit={save} className="card space-y-4">
    <h3>{sign ? 'Edit sign' : 'New sign'}</h3>
    {!sign && <section className="space-y-2"><h4 className="font-semibold">1. Sign video</h4><Recorder clip={clip} onClip={setClip} /></section>}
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
    {busy && pct > 0 && <progress className="w-full" value={pct} max={100} aria-label="Upload progress" />}
    {err && <Alert kind="error">{err}</Alert>}
    <Button type="submit" busy={busy} className="w-full sm:w-auto">{busy && pct ? `Uploading ${pct}%` : 'Save sign'}</Button>
  </form>
}

function Player({ src, reload }: { src: string; reload: () => void }) {
  const ref = useRef<HTMLVideoElement>(null), [speed, setSpeed] = useState(1), [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [src])
  useEffect(() => { if (ref.current) ref.current.playbackRate = speed }, [speed, src])
  if (bad) return <Alert kind="error">The video could not be played. <button type="button" className="underline" onClick={reload}>Try again</button></Alert>
  return <div className="space-y-2">
    <video ref={ref} src={src} controls playsInline aria-label="Sign video" onError={() => setBad(true)} onLoadedData={() => { if (ref.current) ref.current.playbackRate = speed }} />
    <div role="group" aria-label="Playback speed" className="flex items-center gap-2"><span className="text-sm text-muted">Speed</span>
      {[[0.5, 'Slow'], [1, 'Normal']].map(([r, t]) => <Button key={r} variant="secondary" className="min-h-11" aria-pressed={speed === r} onClick={() => setSpeed(r as number)}>{t}</Button>)}</div>
  </div>
}

function Detail({ sign, childId, guardian, done }: { sign: Sign; childId: string; guardian: boolean; done: () => void }) {
  const [url, setUrl] = useState(''), [note, setNote] = useState<{ kind: 'error' | 'success'; text: string } | null>(null), [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false)
  const play = () => { setUrl(''); api(`/signs/${sign.id}/url`).then(r => setUrl(r.url)).catch(e => setNote({ kind: 'error', text: e.message })) }
  useEffect(play, [sign.id])
  async function suggest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true)
    try { await api(`/signs/${sign.id}/suggestions`, 'POST', Object.fromEntries(new FormData(form))); form.reset(); setNote({ kind: 'success', text: 'Sent to the parent for approval.' }) }
    catch (x: any) { setNote({ kind: 'error', text: x.message }) } finally { setBusy(false) }
  }
  const feats = Object.entries(sign.features).flatMap(([g, v]) => v.filter(x => x !== 'unknown').map(x => `${g}: ${words(x)}`))
  return <div className="space-y-4">
    <Button variant="ghost" onClick={done}>← Back to dictionary</Button>
    <div><h2 className="text-3xl">{sign.meaning}</h2><div className="mt-2 flex flex-wrap gap-2"><Badge>{sign.category}</Badge>{sign.status === 'retired' && <Badge warn>Retired</Badge>}</div></div>
    {url ? <Player src={url} reload={play} /> : !note && <Loading text="Loading video…" />}
    {note && <Alert kind={note.kind}>{note.text}</Alert>}
    {sign.context && <section className="card"><h3>Context</h3><p className="mt-1">{sign.context}</p></section>}
    {sign.aliases.length > 0 && <p className="text-muted">Also: {sign.aliases.join(', ')}</p>}
    {feats.length > 0 && <div className="flex flex-wrap gap-2">{feats.map(f => <Badge key={f}>{f}</Badge>)}</div>}
    {guardian ? <>
      <details className="card"><summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">Edit this sign</summary><div className="mt-3"><SignForm sign={sign} childId={childId} done={done} /></div></details>
      <Button variant="danger" busy={busy} onClick={async () => {
        if (!confirm) return setConfirm(true)
        setBusy(true); try { await api(`/signs/${sign.id}`, 'DELETE'); done() } catch (e: any) { setNote({ kind: 'error', text: e.message }); setBusy(false) }
      }}>{confirm ? 'Tap again to delete permanently' : 'Delete sign'}</Button>
    </> : <form onSubmit={suggest} className="card space-y-3"><h3>Suggest a clarification</h3>
      <p className="text-sm text-muted">The parent reviews every suggestion before anything changes.</p>
      <Field label="Suggested meaning"><input className="input" name="meaning" maxLength={100} /></Field>
      <Field label="Suggested context"><textarea className="input" name="context" maxLength={500} /></Field>
      <Field label="Note to the parent (optional)"><input className="input" name="note" maxLength={500} /></Field>
      <Button type="submit" busy={busy}>Send suggestion</Button></form>}
  </div>
}

const MODES = [['meaning', 'Meaning'], ['category', 'Category'], ['gesture', 'Gesture']]
const URL_TTL = 45000

function SignCard({ sign, onOpen }: { sign: Sign; onOpen: () => void }) {
  const ref = useRef<HTMLVideoElement>(null), mount = useRef(true), fetchedAt = useRef(0), wantPlay = useRef(false), retried = useRef(false)
  const [url, setUrl] = useState(''), [failed, setFailed] = useState(false)
  const loadUrl = useCallback(async () => {
    try {
      const r = await api<{ url: string }>(`/signs/${sign.id}/url`)
      if (!mount.current) return ''
      fetchedAt.current = Date.now(); setUrl(r.url); setFailed(false)
      return r.url
    } catch {
      if (mount.current) { setUrl(''); setFailed(true) }
      return ''
    }
  }, [sign.id])
  const attemptPlay = useCallback(() => {
    const v = ref.current
    if (!v) return
    v.muted = true
    const p = v.play()
    if (p) void p.catch(() => {
      if (!wantPlay.current || retried.current) return
      retried.current = true; void loadUrl()
    })
  }, [loadUrl])
  useEffect(() => {
    mount.current = true; void loadUrl()
    return () => { mount.current = false; ref.current?.pause() }
  }, [loadUrl])
  useEffect(() => { if (url && wantPlay.current) attemptPlay() }, [url, attemptPlay])
  const start = () => {
    wantPlay.current = true; retried.current = false
    if (!url || Date.now() - fetchedAt.current > URL_TTL) { void loadUrl(); return }
    attemptPlay()
  }
  const stop = () => {
    wantPlay.current = false
    const v = ref.current
    if (!v) return
    v.pause(); v.currentTime = 0
  }
  return <button type="button" onClick={onOpen} onMouseEnter={start} onMouseLeave={stop} onFocus={start} onBlur={stop}
    className="card group flex flex-col overflow-hidden p-0 text-left transition-colors hover:border-brand-600">
    <span aria-hidden className="relative block aspect-video w-full overflow-hidden bg-brand-100">
      {url && <video ref={ref} src={`${url}#t=0.001`} preload="metadata" muted playsInline aria-hidden="true" tabIndex={-1}
        className="pointer-events-none absolute inset-0 size-full rounded-none bg-brand-100 object-cover"
        onError={() => { if (retried.current) { setUrl(''); setFailed(true) } else { retried.current = true; void loadUrl() } }} />}
      {!url && !failed && <span className="absolute inset-0 grid place-items-center text-brand-700"><Spinner /></span>}
      <span className="absolute bottom-2 right-2 grid size-10 place-items-center rounded-full bg-white text-brand-800 shadow-sm transition-opacity duration-200 group-hover:opacity-0 group-focus-visible:opacity-0">▶</span>
    </span>
    <span className="block space-y-1 p-4"><span className="block text-lg font-bold">{sign.meaning}</span>
      <span className="flex flex-wrap gap-2"><Badge>{sign.category}</Badge>{sign.status === 'retired' && <Badge warn>Retired</Badge>}</span>
      {sign.context && <span className="block text-sm text-muted line-clamp-2">{sign.context}</span>}
      <span className="block pt-1 text-sm font-semibold text-brand-700">View details →</span></span></button>
}
export default function Signs({ childId, guardian, refresh = 0, addSignal = 0 }: { childId: string; guardian: boolean; refresh?: number; addSignal?: number }) {
  const [signs, setSigns] = useState<Sign[] | null>(null), [open, setOpen] = useState<Sign | null>(null), [adding, setAdding] = useState(false)
  const [mode, setMode] = useState('meaning'), [query, setQuery] = useState(''), [cats, setCats] = useState<string[]>([]), [cat, setCat] = useState(''), [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    return api<Sign[]>(`/children/${childId}/signs?${query}`).then(r => { setSigns(r); if (!query) setCats([...new Set(r.map(s => s.category))]) })
      .catch(e => { setSigns([]); setError(e.message) })
  }, [childId, query, refresh])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (addSignal) { setOpen(null); setAdding(true) } }, [addSignal])
  const done = () => { setOpen(null); setAdding(false); load() }
  if (open) return <Detail sign={open} childId={childId} guardian={guardian} done={done} />
  const filter = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setQuery(new URLSearchParams([...new FormData(e.currentTarget)] as [string, string][]).toString()) }
  return <section className="space-y-4">
    <div className="flex items-center justify-between gap-3"><h2>Dictionary</h2>
      {guardian && <Button onClick={() => setAdding(!adding)}>{adding ? 'Cancel' : '+ Add sign'}</Button>}</div>
    {adding && <SignForm childId={childId} done={done} />}
    <div role="tablist" aria-label="How to search" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1">
      {MODES.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => { setMode(k); setCat(''); setQuery('') }}
        className={cx('min-h-11 rounded-lg text-sm font-semibold', mode === k ? 'bg-white text-brand-800 shadow' : 'text-muted')}>{t}</button>)}</div>
    {mode === 'meaning' && <form onSubmit={filter} className="flex items-end gap-2"><div className="flex-1"><Field label="Word or meaning"><input className="input" name="q" /></Field></div><Button type="submit">Search</Button></form>}
    {mode === 'category' && <div className="flex flex-wrap gap-2" role="group" aria-label="Categories">
      {['', ...cats].map(c => <Button key={c} variant="secondary" className="min-h-11 rounded-full px-4 text-sm" aria-pressed={cat === c}
        onClick={() => { setCat(c); setQuery(c ? new URLSearchParams({ category: c }).toString() : '') }}>{c || 'All'}</Button>)}</div>}
    {mode === 'gesture' && <form onSubmit={filter} className="card space-y-3">
      <p className="text-sm text-muted">Describe what you saw. Results are a shortlist to check, not a translation.</p>
      {Object.entries(FEATURES).map(([g, vs]) => <fieldset key={g}><legend className="mb-2 text-sm font-semibold capitalize">{g}</legend>
        <div className="flex flex-wrap gap-2">{vs.filter(v => v !== 'unknown').map(v => <Chip key={v} name={g} value={v} />)}</div></fieldset>)}
      <label className="chip"><input type="checkbox" name="exact" value="true" />Exact matches only</label>
      <div><Button type="submit">Show shortlist</Button></div></form>}
    {error && <Alert kind="error">{error} <button type="button" className="underline" onClick={() => load()}>Retry</button></Alert>}
    {!signs ? <Loading /> : <>
      {!error && <p aria-live="polite" className="text-sm text-muted">{signs.length} {signs.length === 1 ? 'sign' : 'signs'}</p>}
      {!signs.length && !error && (guardian && !query ? <Empty title="No signs yet">Tap “Add sign” to record the first one.</Empty> : <Empty title="No signs found">Try different words, or choose fewer gesture details.</Empty>)}
      <div className="grid gap-4 sm:grid-cols-2">{signs.map(s => <SignCard key={s.id} sign={s} onOpen={() => setOpen(s)} />)}</div></>}
  </section>
}
