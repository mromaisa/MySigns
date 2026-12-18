import { FormEvent, useState } from 'react'
import type { Suggestion } from './lib'
import { listReviewSuggestions, reviewSuggestion, useDemoRevision } from './demo/store'
import { Alert, Badge, Button, Empty, Field } from './ui'

const STATUS = { pending: 'Pending', accepted: 'Approved', rejected: 'Rejected' } as const
const TONE = { pending: 'warn', accepted: 'success', rejected: 'danger' } as const

export default function ReviewSuggestions({ childId }: { childId: string }) {
  useDemoRevision()
  const items = listReviewSuggestions(childId, 'all')
  const pending = items.filter(item => item.status === 'pending')
  const reviewed = items.filter(item => item.status !== 'pending')
  const [busyId, setBusyId] = useState('')
  const [note, setNote] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  async function review(e: FormEvent<HTMLFormElement>, suggestion: Suggestion) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const accept = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'yes'
    setBusyId(suggestion.id)
    setNote(null)
    try {
      const result = await reviewSuggestion(suggestion.id, {
        accept,
        meaning: String(data.get('meaning') ?? ''),
        context: String(data.get('context') ?? ''),
      })
      setNote({
        kind: 'success',
        text: accept
          ? `Suggestion approved. The sign library now shows “${result.sign.meaning}”.`
          : 'Suggestion rejected. The sign was not changed.',
      })
    } catch (error: any) {
      setNote({ kind: 'error', text: error.message })
    } finally {
      setBusyId('')
    }
  }

  return <section className="space-y-6">
    <div>
      <h2>Suggestions to review</h2>
      <p className="mt-1 text-sm text-muted">Approving updates the sign in the sign library. Rejecting leaves the sign unchanged. The teacher sees your decision in their My suggestions tab.</p>
    </div>
    {note && <Alert kind={note.kind}>{note.text}</Alert>}

    {pending.length === 0
      ? <Empty title="Nothing to review">When the teacher suggests a clarification, it will appear here for you to approve or reject.</Empty>
      : <div className="space-y-4">
        {pending.map(suggestion => <form key={suggestion.id} className="card space-y-4" onSubmit={e => review(e, suggestion)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-xs font-bold uppercase tracking-widest text-brand-600">From {suggestion.teacher_name ?? 'Demo Teacher'}</p><h3 className="mt-1">{suggestion.current_meaning}</h3></div>
            <Badge warn>Pending review</Badge>
          </div>
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div><p className="font-semibold text-muted">Current sign</p><p className="mt-1 font-medium">{suggestion.current_meaning}</p>{suggestion.current_context && <p className="mt-1 text-muted">{suggestion.current_context}</p>}</div>
            <div><p className="font-semibold text-brand-700">Teacher’s suggestion</p><p className="mt-1 font-medium">{suggestion.meaning || suggestion.current_meaning}</p>{(suggestion.context || suggestion.current_context) && <p className="mt-1 text-muted">{suggestion.context || suggestion.current_context}</p>}</div>
          </div>
          {suggestion.note && <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm"><span className="font-semibold">Teacher’s note: </span>{suggestion.note}</p>}
          <Field label="Meaning (edit before approving if needed)"><input className="input" name="meaning" maxLength={100} defaultValue={suggestion.meaning || suggestion.current_meaning} /></Field>
          <Field label="Context (edit before approving if needed)"><textarea className="input" name="context" maxLength={500} defaultValue={suggestion.context || suggestion.current_context} /></Field>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" value="yes" busy={busyId === suggestion.id}>Approve &amp; update sign</Button>
            <Button type="submit" variant="secondary" value="no" disabled={busyId !== ''}>Reject suggestion</Button>
          </div>
        </form>)}
      </div>}

    {reviewed.length > 0 && <div className="space-y-3">
      <h3>Reviewed suggestions</h3>
      {reviewed.map(item => <article key={item.id} className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone={TONE[item.status]}>{STATUS[item.status]}</Badge>
          <span className="text-sm text-muted">{item.reviewed_at ? new Date(item.reviewed_at).toLocaleString() : ''}</span>
        </div>
        <div className="text-sm">
          <p><span className="font-semibold">Sign: </span>{item.current_meaning}</p>
          <p className="mt-1 text-muted"><span className="font-semibold text-ink">Teacher suggested: </span>{item.meaning || item.current_meaning}{item.context ? ` — ${item.context}` : ''}</p>
          {item.note && <p className="mt-1 text-muted"><span className="font-semibold text-ink">Note: </span>{item.note}</p>}
        </div>
      </article>)}
    </div>}
  </section>
}
