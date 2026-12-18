import { useDemoRevision, listMySuggestions } from './demo/store'
import { Badge, Empty } from './ui'

const STATUS = { pending: 'Pending', accepted: 'Approved', rejected: 'Rejected' } as const
const TONE = { pending: 'warn', accepted: 'success', rejected: 'danger' } as const

export default function TeacherSuggestions({ childId }: { childId: string }) {
  useDemoRevision()
  const items = listMySuggestions(childId, 'all')
  return <section className="space-y-4">
    <div>
      <h2>My suggestions</h2>
      <p className="mt-1 text-sm text-muted">Track every clarification you have sent and the parent’s decision. Approved updates appear in the sign library.</p>
    </div>
    {items.length === 0
      ? <Empty title="No suggestions yet">Open a sign from the sign library and use “Suggest a clarification”. Your suggestions and the parent’s decision will appear here.</Empty>
      : items.map(item => <article key={item.id} className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone={TONE[item.status]}>{STATUS[item.status]}</Badge>
          <span className="text-sm text-muted">{new Date(item.created_at).toLocaleString()}</span>
        </div>
        <div>
          <h3>{item.meaning || item.current_meaning}</h3>
          <p className="mt-0.5 text-sm text-muted">Suggestion for the sign “{item.current_meaning}”</p>
        </div>
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
          <p><span className="font-semibold">Current sign: </span>{item.current_meaning}{item.current_context && ` — ${item.current_context}`}</p>
          <p><span className="font-semibold">Suggested: </span>{item.meaning || '—'}{item.context && ` — ${item.context}`}</p>
          {item.note && <p><span className="font-semibold">Your note: </span>{item.note}</p>}
        </div>
        {item.reviewed_at && <p className="text-sm text-muted">Reviewed by the parent on {new Date(item.reviewed_at).toLocaleString()}</p>}
        {item.status === 'pending' && <p className="text-sm text-amber-900">Waiting for the parent to approve or reject this suggestion.</p>}
        {item.status === 'rejected' && <p className="text-sm text-muted">The parent kept the original sign unchanged.</p>}
      </article>)}
  </section>
}
