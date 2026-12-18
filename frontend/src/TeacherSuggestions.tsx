import { useEffect, useState } from 'react'
import { mySuggestions, Suggestion } from './lib'
import { Alert, Badge, Empty, Loading } from './ui'

const STATUS = { pending: 'Pending', accepted: 'Approved', rejected: 'Rejected' } as const

export default function TeacherSuggestions({ childId }: { childId: string }) {
  const [items, setItems] = useState<Suggestion[] | null>(null), [err, setErr] = useState('')
  useEffect(() => { setErr(''); mySuggestions(childId).then(setItems).catch(e => { setErr(e.message); setItems([]) }) }, [childId])
  return <section className="space-y-3">
    <h1>My suggestions</h1>
    {err && <Alert kind="error">{err}</Alert>}
    {!items ? <Loading /> : !items.length ? <Empty title="No suggestions yet">Suggest an update from a sign and the parent’s response will appear here.</Empty>
      : items.map(g => <article key={g.id} className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><Badge warn={g.status === 'pending'}>{STATUS[g.status]}</Badge>
          <span className="text-sm text-muted">{new Date(g.created_at).toLocaleDateString()}</span></div>
        <div><h2 className="text-lg font-semibold">{g.meaning || g.current_meaning}</h2><p className="text-sm text-muted">Update for “{g.current_meaning}”</p></div>
        <div className="space-y-1 text-sm">
          <p><span className="font-semibold">Current: </span>{g.current_meaning}{g.current_context && ` — ${g.current_context}`}</p>
          {(g.meaning || g.context) && <p><span className="font-semibold">Suggested: </span>{g.meaning || '—'}{g.context && ` — ${g.context}`}</p>}
          {g.note && <p><span className="font-semibold">Note: </span>{g.note}</p>}
        </div>
        {g.reviewed_at && <p className="text-sm text-muted">Reviewed {new Date(g.reviewed_at).toLocaleDateString()}</p>}
      </article>)}
  </section>
}
