import { FormEvent, useEffect, useState } from 'react'
import { api } from './lib'
import { Alert, Button, Empty, Field, Loading } from './ui'

export default function Sharing({ childId, part, onPending, onChanged }: { childId: string; part: 'share' | 'review'; onPending?: (n: number) => void; onChanged?: () => void }) {
  const [teachers, setTeachers] = useState<any[] | null>(null), [pending, setPending] = useState<any[]>([]), [link, setLink] = useState(''), [copied, setCopied] = useState(false)
  const [err, setErr] = useState(''), [confirm, setConfirm] = useState(''), [busy, setBusy] = useState(false)
  const load = () => Promise.all([api(`/children/${childId}/access`), api(`/children/${childId}/suggestions`)])
    .then(([a, s]) => { setTeachers(a); setPending(s); onPending?.(s.length) }).catch(e => { setTeachers([]); setErr(e.message) })
  useEffect(() => { load() }, [childId])
  const run = (p: Promise<unknown>, changed = false) => p.then(() => { setConfirm(''); if (changed) onChanged?.(); return load() }).catch(e => setErr(e.message))
  async function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr(''); setCopied(false)
    try { const r = await api(`/children/${childId}/invitations`, 'POST', { email: new FormData(e.currentTarget).get('email') }); setLink(`${location.origin}/#invite=${r.token}`) }
    catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  return <section className="space-y-6">
    {err && <Alert kind="error">{err}</Alert>}
    <div hidden={part !== 'share'} className="space-y-3"><h1>Sharing &amp; access</h1>
      <form onSubmit={invite} className="card space-y-3">
        <p className="text-sm text-muted">Create a link and send it to the teacher. It works once and expires in 48 hours.</p>
        <Field label="Teacher’s email (optional, locks the link to them)"><input className="input" name="email" type="email" /></Field>
        <Button type="submit" busy={busy}>Create invitation link</Button></form>
      {link && <div className="card space-y-2"><Field label="Invitation link"><input className="input" readOnly value={link} onFocus={e => e.target.select()} /></Field>
        <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy link'}</Button></div>}
      <h3>Teachers with access</h3>
      {!teachers ? <Loading /> : !teachers.length ? <p className="text-muted">No teachers yet.</p> : teachers.map(t => <div key={t.id} className="card flex items-center justify-between gap-3">
        <div className="min-w-0"><p className="font-semibold">{t.name}</p><p className="truncate text-sm text-muted">{t.email}</p></div>
        <Button variant={confirm === t.id ? 'danger' : 'secondary'} onClick={() => confirm === t.id ? run(api(`/children/${childId}/access/${t.id}`, 'DELETE')) : setConfirm(t.id)}>{confirm === t.id ? 'Confirm revoke' : 'Revoke access'}</Button></div>)}
    </div>
    <div hidden={part !== 'review'} className="space-y-3"><h1>Suggestions to review</h1>
      {!pending.length && <Empty title="Nothing to review">Teacher suggestions will appear here.</Empty>}
      {pending.map(g => <form className="card space-y-3" key={g.id} onSubmit={e => {
        e.preventDefault()
        const accept = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'yes'
        run(api(`/suggestions/${g.id}/review`, 'POST', { ...Object.fromEntries(new FormData(e.currentTarget)), accept }), true)
      }}>
        <div className="rounded-xl bg-slate-100 p-3 text-sm"><p className="font-semibold">Current</p><p>{g.current_meaning}{g.current_context && ` — ${g.current_context}`}</p></div>
        {g.note && <p className="text-sm">Teacher’s note: {g.note}</p>}
        <Field label="Meaning (edit before accepting if needed)"><input className="input" name="meaning" defaultValue={g.meaning || g.current_meaning} /></Field>
        <Field label="Context"><textarea className="input" name="context" defaultValue={g.context || g.current_context} /></Field>
        <div className="flex gap-2"><Button type="submit" value="yes">Approve &amp; update</Button><Button type="submit" variant="secondary" value="no">Reject</Button></div>
      </form>)}
    </div>
  </section>
}
