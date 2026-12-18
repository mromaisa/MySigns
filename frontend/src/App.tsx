import { FormEvent, useEffect, useState } from 'react'
import { api, getDemoRole, setDemoRole, Child, User } from './lib'
import { Alert, Avatar, Button, Empty, Field, Loading, cx } from './ui'
import Layout from './Layout'
import Signs from './Signs'
import Sharing from './Sharing'
import Connect from './Connect'
import { clearInvite, storedInvite } from './invite'
import TeacherSuggestions from './TeacherSuggestions'

const values = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
type Note = { kind: 'error' | 'success' | 'info'; text: string } | null
const Screen = ({ children }: { children: React.ReactNode }) => (
  <main className="grid min-h-dvh place-items-center bg-brand-50 p-4">
    <div className="card w-full max-w-md space-y-4 p-6">{children}</div>
  </main>
)

function ManageChild({ child, onDone }: { child: Child; onDone: () => void }) {
  const [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false), [err, setErr] = useState('')
  async function rename(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr('')
    try { await api(`/children/${child.id}`, 'PATCH', values(e)); onDone() } catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  async function remove() {
    if (!confirm) return setConfirm(true)
    setBusy(true)
    try { await api(`/children/${child.id}`, 'DELETE'); onDone() } catch (x: any) { setErr(x.message); setBusy(false) }
  }
  return <details className="card"><summary className="min-h-11 cursor-pointer py-2 font-semibold">Manage {child.display_name}’s profile</summary>
    <form onSubmit={rename} className="mt-3 space-y-3"><Field label="Name"><input className="input" name="display_name" defaultValue={child.display_name} required maxLength={60} /></Field>
      <Button type="submit" busy={busy}>Save name</Button></form>
    <div className="mt-4 space-y-2 border-t border-line pt-4"><p className="text-sm text-muted">Removing a profile hides its dictionary from you and from every teacher.</p>
      <Button variant="danger" busy={busy} onClick={remove}>{confirm ? 'Tap again to remove profile' : 'Remove profile'}</Button></div>
    {err && <Alert kind="error">{err}</Alert>}</details>
}

const Dashboard = ({ user, child, go }: { user: User; child: Child; go: (tab: string, add?: boolean) => void }) => {
  const [s, setS] = useState<{ signs: number; teachers: number; pending: number } | null>(null)
  useEffect(() => {
    Promise.all([api<any[]>(`/children/${child.id}/signs`), api<any[]>(`/children/${child.id}/access`), api<any[]>(`/children/${child.id}/suggestions`)])
      .then(([a, b, c]) => setS({ signs: a.length, teachers: b.length, pending: c.length })).catch(() => setS(null))
  }, [child.id])
  const stat = (n: number | undefined, label: string, tab: string) => <button type="button" onClick={() => go(tab)} className="card text-left hover:border-brand-600">
    <span className="block text-3xl font-bold text-brand-700">{n ?? '–'}</span><span className="text-sm text-muted">{label}</span></button>
  return <section className="space-y-6">
    <div><h1 className="text-3xl">Welcome back, {user.name.split(' ')[0]}!</h1><p className="text-muted">Here’s {child.display_name}’s dictionary at a glance.</p></div>
    <div className="rounded-2xl bg-brand-100 p-5"><h2 className="mb-3 text-lg">Quick actions for {child.display_name}</h2>
      <div className="flex flex-wrap gap-2"><Button onClick={() => go('dictionary', true)}>Add a sign</Button><Button variant="secondary" onClick={() => go('dictionary')}>Open dictionary</Button><Button variant="secondary" onClick={() => go('share')}>Manage sharing</Button></div></div>
    <div className="grid gap-3 sm:grid-cols-3">{stat(s?.signs, 'Signs recorded', 'dictionary')}{stat(s?.teachers, 'Teachers with access', 'share')}{stat(s?.pending, 'Suggestions to review', 'review')}</div>
  </section>
}

function Home({ user, onSwitchRole }: { user: User; onSwitchRole: (role: 'parent' | 'teacher') => void }) {
  const [children, setChildren] = useState<Child[] | null>(null), [selected, setSelected] = useState(''), [note, setNote] = useState<Note>(null)
  const parent = user.role === 'parent'
  const [tab, setTab] = useState(parent ? 'dashboard' : 'dictionary'), [pending, setPending] = useState(0), [dictVersion, setDictVersion] = useState(0), [addSignal, setAddSignal] = useState(0)
  const [adding, setAdding] = useState(false), [busy, setBusy] = useState(false)
  const load = (select?: string) => api<Child[]>('/children').then(r => {
    setChildren(r); setSelected(s => select && r.some(c => c.id === select) ? select : r.some(c => c.id === s) ? s : r[0]?.id ?? '')
  }).catch(e => setNote({ kind: 'error', text: e.message }))
  useEffect(() => {
    const token = storedInvite()
    if (!token) { load(); return }
    api('/invitations/accept', 'POST', { token })
      .then(() => { clearInvite(); setNote({ kind: 'success', text: 'Invitation accepted.' }) })
      .catch(e => { if (e.status === 404) clearInvite(); setNote({ kind: 'error', text: e.message }) })
      .finally(() => load())
  }, [])
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true)
    try { await api('/children', 'POST', values(e)); form.reset(); setAdding(false); load() } catch (x: any) { setNote({ kind: 'error', text: x.message }) } finally { setBusy(false) }
  }
  const go = (t: string, addNew = false) => { setTab(t); if (addNew) setAddSignal(n => n + 1) }
  const cur = children?.find(c => c.id === selected)
  const tabs = parent ? [{ id: 'dashboard', label: 'Dashboard' }, { id: 'children', label: 'Children' }, { id: 'dictionary', label: 'Dictionary' }, { id: 'share', label: 'Sharing' }, { id: 'review', label: 'Suggestions', badge: pending }]
    : [{ id: 'dictionary', label: 'Search signs' }, { id: 'my-suggestions', label: 'My suggestions' }]
  const topTabs = parent ? undefined : [{ id: 'connect', label: 'Connect' }]
  const childNav = !parent && children ? { items: children.map(c => ({ id: c.id, name: c.display_name })), selected, onSelect: (id: string) => { setSelected(id); if (tab === 'connect') setTab('dictionary') } } : undefined

  return <Layout
    name={user.name}
    role={user.role}
    tabs={tabs}
    tab={tab}
    onTab={setTab}
    onSignOut={() => onSwitchRole(parent ? 'teacher' : 'parent')}
    childNav={childNav}
    topTabs={topTabs}
  >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-brand-50 px-4 py-2 text-sm">
        <span>Live demo mode — viewing as <strong>{parent ? 'Demo Parent' : 'Demo Teacher'}</strong></span>
        <div className="flex gap-2">
          <Button type="button" variant={parent ? 'primary' : 'secondary'} onClick={() => onSwitchRole('parent')} disabled={parent}>Demo Parent</Button>
          <Button type="button" variant={!parent ? 'primary' : 'secondary'} onClick={() => onSwitchRole('teacher')} disabled={!parent}>Demo Teacher</Button>
        </div>
      </div>

      {note && <Alert kind={note.kind}>{note.text}</Alert>}
      {!children ? <Loading /> : <>
        {parent && tab !== 'children' && children.length > 0 && <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Your children">
          {children.map(c => <button key={c.id} type="button" aria-pressed={c.id === selected} onClick={() => setSelected(c.id)}
            className={cx('flex min-h-12 items-center gap-2 rounded-full border px-4 font-semibold', c.id === selected ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-400 bg-white')}>
            <Avatar name={c.display_name} /><span>{c.display_name}</span></button>)}</div>}
        {!children.length && tab !== 'children' && tab !== 'connect' && (parent
          ? <Empty title="Add your first child">Create a profile, then record the signs your child uses at home.<span className="mt-4 block"><Button onClick={() => { setAdding(true); setTab('children') }}>Add a child</Button></span></Empty>
          : <Empty title="No shared dictionaries yet">Ask a parent for an invitation code, link, or QR code, then connect in the Connect tab.<span className="mt-4 block"><Button onClick={() => setTab('connect')}>Connect a child</Button></span></Empty>)}
        {parent && tab === 'children' && <section className="space-y-4">
          <div className="flex items-center justify-between gap-3"><h1>My children</h1><Button onClick={() => setAdding(!adding)}>{adding ? 'Cancel' : '+ Add child'}</Button></div>
          {adding && <form onSubmit={add} className="card space-y-3"><Field label="Child’s name"><input className="input" name="display_name" required maxLength={60} /></Field><Button type="submit" busy={busy}>Save child</Button></form>}
          {children.map(c => <div key={c.id} className="card space-y-3"><div className="flex items-center gap-3"><Avatar name={c.display_name} big /><h2>{c.display_name}</h2></div>
            <Button onClick={() => { setSelected(c.id); setTab('dictionary') }}>Open dictionary</Button><ManageChild child={c} onDone={load} /></div>)}
        </section>}
        {parent && cur && tab === 'dashboard' && <Dashboard user={user} child={cur} go={go} />}
        {!parent && tab === 'connect' && <Connect onConnected={cid => { setNote({ kind: 'success', text: 'Invitation accepted.' }); load(cid); setTab('dictionary') }} />}
        {selected && <div key={selected}><div hidden={tab !== 'dictionary'}><Signs childId={selected} guardian={parent} refresh={dictVersion} addSignal={addSignal} /></div>
          {parent && <div hidden={tab !== 'share' && tab !== 'review'}><Sharing childId={selected} part={tab === 'review' ? 'review' : 'share'} onPending={setPending} onChanged={() => setDictVersion(v => v + 1)} /></div>}
          {!parent && tab === 'my-suggestions' && <TeacherSuggestions childId={selected} />}</div>}
      </>}
    </div>
  </Layout>
}

export default function App() {
  const [role, setRole] = useState<'parent' | 'teacher'>(getDemoRole)
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    setUser(undefined); setMsg('')
    api<User>('/me').then(setUser).catch(e => setMsg(e.message))
  }, [role])

  function switchRole(next: 'parent' | 'teacher') {
    setDemoRole(next)
    setRole(next)
  }

  if (user) return <Home key={user.id} user={user} onSwitchRole={switchRole} />
  return <Screen>{msg ? <Alert kind="error">{msg}</Alert> : <Loading />}</Screen>
}