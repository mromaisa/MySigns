import { ReactNode } from 'react'
import { Button, Logo, cx } from './ui'
export type Tab = { id: string; label: string; badge?: number }
type Props = { name: string; role: string; tabs: Tab[]; tab: string; onTab: (id: string) => void; onSignOut: () => void; children: ReactNode }

export default function Layout({ name, role, tabs, tab, onTab, onSignOut, children }: Props) {
  return <div className="min-h-dvh pb-28 sm:pb-8">
    <header className="sticky top-0 z-10 border-b border-line bg-white">
      <div className="mx-auto flex min-h-16 max-w-3xl items-center gap-3 px-4">
        <Logo /><span className="text-lg font-bold">My Signs</span>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm text-muted sm:inline">{name} · {role}</span>
          <Button variant="secondary" className="min-h-11 px-3 text-sm" onClick={onSignOut}>Sign out</Button>
        </div>
      </div>
    </header>
    {tabs.length > 1 && <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0">
      <div className="mx-auto flex max-w-3xl gap-1 p-2 sm:px-4">
        {tabs.map(t => <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}
          className={cx('flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-5 font-semibold sm:flex-none', tab === t.id ? 'bg-brand-100 text-brand-800' : 'text-muted hover:bg-slate-100')}>
          {t.label}{!!t.badge && <span className="rounded-full bg-red-700 px-2 text-xs text-white">{t.badge}</span>}
        </button>)}
      </div>
    </nav>}
    <main className="mx-auto max-w-3xl px-4 py-5">{children}</main>
  </div>
}
