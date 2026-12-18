import { FormEvent, useEffect, useState } from 'react'
import { api, supabase, Child, User } from './lib'
import { Alert, Avatar, Button, Empty, Field, Loading, Logo, cx } from './ui'
import Layout from './Layout'
import Signs from './Signs'
import Sharing from './Sharing'

const values = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
type Note = { kind: 'error' | 'success' | 'info'; text: string } | null
const Screen = ({ children }: { children: React.ReactNode }) => <main className="grid min-h-dvh place-items-center p-4"><div className="card w-full max-w-md space-y-4 p-6">{children}</div></main>

function Auth() {
  const [signup, setSignup] = useState(false), [note, setNote] = useState<Note>(null), [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const v = values(e) as { email: string; password: string }
    setBusy(true)
    const { data, error } = signup ? await supabase.auth.signUp(v) : await supabase.auth.signInWithPassword(v)
    setBusy(false)
    setNote(error ? { kind: 'error', text: error.message } : signup && !data.session ? { kind: 'info', text: 'Check your email to confirm, then sign in.' } : null)
  }
  return <Screen><form onSubmit={submit} className="space-y-4">
    <div className="space-y-2"><Logo /><h1 className="text-3xl">My Signs</h1><p className="text-muted">Your child’s home signs, understood by everyone who helps them.</p></div>
    <Field label="Email"><input className="input" name="email" type="email" autoComplete="email" required /></Field>
    <Field label="Password (8+ characters)"><input className="input" name="password" type="password" minLength={8} autoComplete={signup ? 'new-password' : 'current-password'} required /></Field>
    {note && <Alert kind={note.kind}>{note.text}</Alert>}
    <Button type="submit" busy={busy} className="w-full">{signup ? 'Create account' : 'Sign in'}</Button>
    <Button type="button" variant="ghost" className="w-full" onClick={() => { setSignup(!signup); setNote(null) }}>{signup ? 'I already have an account' : 'New here? Create an account'}</Button>
  </form></Screen>
}

function Home({ user }: { user: User }) {
  const [children, setChildren] = useState<Child[] | null>(null), [selected, setSelected] = useState(''), [note, setNote] = useState<Note>(null)
  const [tab, setTab] = useState('dictionary'), [pending, setPending] = useState(0), [dictVersion, setDictVersion] = useState(0), [adding, setAdding] = useState(false), [busy, setBusy] = useState(false)
  const parent = user.role === 'parent'
  const load = () => api<Child[]>('/children').then(r => { setChildren(r); setSelected(s => r.some(c => c.id === s) ? s : r[0]?.id ?? '') }).catch(e => setNote({ kind: 'error', text: e.message }))
  useEffect(() => {
    const token = sessionStorage.getItem('invite')
    if (!token) { load(); return }
    sessionStorage.removeItem('invite')
    api('/invitations/accept', 'POST', { token }).then(() => setNote({ kind: 'success', text: 'Invitation accepted.' })).catch(e => setNote({ kind: 'error', text: e.message })).finally(load)
  }, [])
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true)
    try { await api('/children', 'POST', values(e)); form.reset(); setAdding(false); load() } catch (x: any) { setNote({ kind: 'error', text: x.message }) } finally { setBusy(false) }
  }
  return <Layout name={user.name} role={user.role} tabs={parent ? [{ id: 'dictionary', label: 'Dictionary' }, { id: 'share', label: 'Share & review', badge: pending }] : [{ id: 'dictionary', label: 'Dictionary' }]}
    tab={tab} onTab={setTab} onSignOut={() => supabase.auth.signOut()}>
    <div className="space-y-5">
      {note && <Alert kind={note.kind}>{note.text}</Alert>}
      {!children ? <Loading /> : <>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={parent ? 'Your children' : 'Shared with you'}>
          {children.map(c => <button key={c.id} type="button" aria-pressed={c.id === selected} onClick={() => setSelected(c.id)}
            className={cx('flex min-h-12 items-center gap-2 rounded-full border px-4 font-semibold', c.id === selected ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-400 bg-white')}>
            <Avatar name={c.display_name} /><span>{c.display_name}</span></button>)}
          {parent && <Button variant="secondary" className="rounded-full" onClick={() => setAdding(!adding)}>{adding ? 'Cancel' : '+ Add child'}</Button>}
        </div>
        {adding && <form onSubmit={add} className="card space-y-3"><Field label="Child’s name"><input className="input" name="display_name" required maxLength={60} /></Field><Button type="submit" busy={busy}>Save child</Button></form>}
        {!children.length && !adding && (parent
          ? <Empty title="Add your first child">Create a profile, then record the signs your child uses at home.</Empty>
          : <Empty title="No shared dictionaries yet">Ask a parent for an invitation link and open it while signed in as a teacher.</Empty>)}
        {selected && <div key={selected}><div hidden={tab !== 'dictionary'}><Signs childId={selected} guardian={parent} refresh={dictVersion} /></div>
          {parent && <div hidden={tab !== 'share'}><Sharing childId={selected} onPending={setPending} onChanged={() => setDictVersion(v => v + 1)} /></div>}</div>}
      </>}
    </div>
  </Layout>
}

export default function App() {
  const [uid, setUid] = useState<string | null | undefined>(undefined), [user, setUser] = useState<User | null | undefined>(undefined), [msg, setMsg] = useState('')
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUid(s?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    setUser(undefined); setMsg('')
    if (uid) api<User>('/me').then(setUser).catch(e => e.status === 403 ? setUser(null) : setMsg(e.message))
  }, [uid])
  if (uid === undefined) return <Screen><Loading /></Screen>
  if (!uid) return <Auth />
  if (user) return <Home key={uid} user={user} />
  if (user === undefined) return <Screen>{msg ? <><Alert kind="error">{msg}</Alert><Button variant="secondary" onClick={() => supabase.auth.signOut()}>Sign out</Button></> : <Loading />}</Screen>
  return <Screen><form className="space-y-4" onSubmit={e => { e.preventDefault(); api<User>('/me', 'POST', values(e)).then(setUser).catch(x => setMsg(x.message)) }}>
    <h1>Welcome to My Signs</h1><Field label="Your name"><input className="input" name="name" required maxLength={80} /></Field>
    <fieldset className="space-y-2"><legend className="mb-1 text-sm font-semibold">I am a…</legend>
      {[['parent', 'Parent', 'Record and manage my child’s signs'], ['teacher', 'Teacher', 'View dictionaries shared with me']].map(([v, t, d], i) =>
        <label key={v} className="card block cursor-pointer has-checked:border-brand-700 has-checked:bg-brand-50 has-checked:ring-2 has-checked:ring-brand-700">
          <input className="sr-only" type="radio" name="role" value={v} defaultChecked={i === 0} /><span className="block font-semibold">{t}</span><span className="text-sm text-muted">{d}</span></label>)}
    </fieldset>
    {msg && <Alert kind="error">{msg}</Alert>}<Button type="submit" className="w-full">Continue</Button></form></Screen>
}
