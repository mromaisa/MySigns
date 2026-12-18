import { useState } from 'react'
import type { DemoRole } from './demo/types'
import { getDemoChild, listMySuggestions, listReviewSuggestions, listSigns, useDemoRevision } from './demo/store'
import Layout from './Layout'
import ReviewSuggestions from './ReviewSuggestions'
import Signs from './Signs'
import TeacherSuggestions from './TeacherSuggestions'
import { Avatar, Badge } from './ui'

type Props = {
  role: DemoRole
  onSwitchRole: (role: DemoRole) => void
  onReset: () => void
}

export default function DemoDashboard({ role, onSwitchRole, onReset }: Props) {
  useDemoRevision()
  const parent = role === 'parent'
  const child = getDemoChild()
  const signCount = listSigns(child.id, role).length
  const pendingCount = parent
    ? listReviewSuggestions(child.id, 'pending').length
    : listMySuggestions(child.id, 'pending').length
  const [tab, setTab] = useState('signs')
  const other: DemoRole = parent ? 'teacher' : 'parent'
  const tabs = [
    { id: 'signs', label: 'Sign library' },
    { id: 'suggestions', label: parent ? 'Suggestions' : 'My suggestions', badge: pendingCount },
  ]

  return <Layout
    name={parent ? 'Demo Parent' : 'Demo Teacher'}
    role={role}
    tabs={tabs}
    tab={tab}
    onTab={setTab}
    onSwitchRole={() => onSwitchRole(other)}
    switchLabel={`Switch to ${other === 'parent' ? 'Parent' : 'Teacher'}`}
    onReset={onReset}
  >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-600/25 bg-brand-50 px-4 py-3">
        <div><p className="font-bold text-brand-800">Hackathon Demo Mode</p><p className="text-sm text-muted">No login required · changes stay in this browser.</p></div>
        <Badge tone="success">Viewing as {parent ? 'Parent' : 'Teacher'}</Badge>
      </div>

      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Avatar name={child.display_name} big />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Shared child profile</p>
            <h1 className="mt-0.5 text-3xl">{child.display_name}</h1>
            <p className="mt-1 text-sm text-muted">{parent ? 'Manage Maya’s home signs and review teacher suggestions.' : 'Explore Maya’s home signs and suggest clarifications for the parent.'}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Badge>{signCount} {signCount === 1 ? 'sign' : 'signs'}</Badge>
          <Badge tone="success">{parent ? 'Parent access' : 'Teacher access'}</Badge>
        </div>
      </section>

      {tab === 'signs' && <Signs childId={child.id} guardian={parent} />}
      {tab === 'suggestions' && (parent
        ? <ReviewSuggestions childId={child.id} />
        : <TeacherSuggestions childId={child.id} />)}
    </div>
  </Layout>
}
