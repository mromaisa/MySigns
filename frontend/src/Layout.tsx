import { ReactNode, useState } from 'react'
import { Button, Logo, cx } from './ui'
export type Tab = { id: string; label: string; badge?: number }
type Props = {
  name: string
  role: string
  tabs: Tab[]
  tab: string
  onTab: (id: string) => void
  onSwitchRole: () => void
  switchLabel: string
  onReset: () => void
  children: ReactNode
}

function ResetControl({ onReset, compact }: { onReset: () => void; compact?: boolean }) {
  const [confirm, setConfirm] = useState(false)
  return <Button type="button" variant={confirm ? 'danger' : 'secondary'} className={cx(compact && 'min-h-10 px-3 text-xs')} onClick={() => {
    if (confirm) { setConfirm(false); onReset() } else setConfirm(true)
  }}>{confirm ? (compact ? 'Confirm reset' : 'Click again to reset') : compact ? 'Reset demo' : 'Reset demo data'}</Button>
}

export default function Layout({ name, role, tabs, tab, onTab, onSwitchRole, switchLabel, onReset, children }: Props) {
  return <div className="min-h-dvh lg:flex">
    <aside className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:gap-6 lg:border-r lg:border-t-0 lg:p-4">
      <div className="hidden items-center gap-3 lg:flex"><Logo /><div><p className="font-bold leading-tight">My Signs</p><p className="text-xs text-muted">Hackathon demo</p></div></div>
      <nav aria-label="Demo sections" className="flex gap-1 p-1 lg:flex-col lg:gap-1 lg:p-0">
        {tabs.map(item => <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined} onClick={() => onTab(item.id)}
          className={cx('flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold lg:w-full lg:flex-none lg:justify-start lg:px-4 lg:text-base', tab === item.id ? 'bg-brand-700 text-white' : 'text-muted hover:bg-brand-50')}>
          {item.label}
          {!!item.badge && <span className="min-w-6 rounded-full bg-red-700 px-2 py-0.5 text-xs text-white">{item.badge}</span>}
        </button>)}
      </nav>
      <div className="mt-auto hidden space-y-2 border-t border-line pt-4 lg:block">
        <div className="pb-2"><p className="font-semibold">{name}</p><p className="text-sm capitalize text-muted">{role} · Demo account</p></div>
        <Button type="button" variant="secondary" className="w-full" onClick={onSwitchRole}>{switchLabel}</Button>
        <ResetControl onReset={onReset} />
      </div>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-10 flex min-h-16 items-center gap-2 border-b border-line bg-white px-4 lg:hidden">
        <Logo /><span className="hidden text-lg font-bold sm:inline">My Signs</span>
        <div className="ml-auto flex items-center gap-2">
          <ResetControl compact onReset={onReset} />
          <Button type="button" className="min-h-10 px-3 text-xs" onClick={onSwitchRole}>{switchLabel}</Button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6 pb-28 lg:px-8 lg:pb-10">{children}</main>
    </div>
  </div>
}
