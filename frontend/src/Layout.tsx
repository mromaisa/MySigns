import { ReactNode } from 'react'
import { Avatar, Button, Logo, cx } from './ui'
export type Tab = { id: string; label: string; badge?: number }
export type NavChild = { id: string; name: string }
type ChildNav = { items: NavChild[]; selected: string; onSelect: (id: string) => void }
type Props = { name: string; role: string; tabs: Tab[]; tab: string; onTab: (id: string) => void; onSignOut: () => void; childNav?: ChildNav; topTabs?: Tab[]; children: ReactNode }

export default function Layout({ name, role, tabs, tab, onTab, onSignOut, childNav, topTabs = [], children }: Props) {
  const many = tabs.length + topTabs.length > 1
  const tree = childNav && childNav.items.length > 0 ? childNav : undefined
  const topActive = topTabs.some(t => t.id === tab)
  return <div className="min-h-dvh lg:flex">
    <aside className={cx('fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:gap-6 lg:border-r lg:border-t-0 lg:p-4', !many && 'hidden')}>
      <div className="hidden items-center gap-3 lg:flex"><Logo /><div><p className="font-bold leading-tight">My Signs</p><p className="text-xs text-muted">Home &amp; school</p></div></div>
      {many && (tree
        ? <nav aria-label="Main and children" className="flex gap-1 overflow-x-auto p-1 lg:min-h-0 lg:flex-col lg:gap-1 lg:overflow-y-auto lg:p-0">
          {topTabs.map(t => <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}
            className={cx('flex min-h-12 shrink-0 items-center justify-center gap-1 rounded-lg px-3 text-sm font-semibold lg:w-full lg:justify-start lg:px-4', tab === t.id ? 'bg-brand-700 text-white' : 'text-muted hover:bg-brand-50')}>
            {t.label}{!!t.badge && <span className="rounded-full bg-red-700 px-2 text-xs text-white">{t.badge}</span>}</button>)}
          <p className="hidden px-4 pb-1 text-xs font-semibold uppercase tracking-wide text-muted lg:block">Children</p>
          {tree.items.map(c => <div key={c.id} className="flex shrink-0 items-center gap-1 lg:block">
            <button type="button" aria-pressed={c.id === tree.selected && !topActive} onClick={() => tree.onSelect(c.id)}
              className={cx('flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold lg:w-full', c.id === tree.selected && !topActive ? 'bg-brand-700 text-white' : 'text-muted hover:bg-brand-50')}>
              <Avatar name={c.name} /><span className="truncate">{c.name}</span></button>
            {c.id === tree.selected && !topActive && <div className="flex gap-1 lg:ml-3 lg:mt-1 lg:flex-col lg:border-l lg:border-line lg:pl-3">
              {tabs.map(t => <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}
                className={cx('flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-3 text-xs font-semibold lg:text-sm', tab === t.id ? 'bg-brand-100 text-brand-800' : 'text-muted hover:bg-brand-50')}>
                {t.label}{!!t.badge && <span className="rounded-full bg-red-700 px-2 text-xs text-white">{t.badge}</span>}</button>)}
            </div>}
          </div>)}
        </nav>
        : <nav aria-label="Main" className="flex p-1 lg:flex-col lg:gap-1 lg:p-0">
          {topTabs.map(t => <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}
            className={cx('flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-semibold lg:flex-none lg:flex-row lg:justify-start lg:gap-2 lg:px-4 lg:text-base', tab === t.id ? 'bg-brand-700 text-white' : 'text-muted hover:bg-brand-50')}>
            {t.label}{!!t.badge && <span className="rounded-full bg-red-700 px-2 text-xs text-white">{t.badge}</span>}</button>)}
          {tabs.map(t => <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}
            className={cx('flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-semibold lg:flex-none lg:flex-row lg:justify-start lg:gap-2 lg:px-4 lg:text-base', tab === t.id ? 'bg-brand-700 text-white' : 'text-muted hover:bg-brand-50')}>
            {t.label}{!!t.badge && <span className="rounded-full bg-red-700 px-2 text-xs text-white">{t.badge}</span>}</button>)}
        </nav>)}
      <div className="mt-auto hidden space-y-2 border-t border-line pt-4 lg:block"><p className="font-semibold">{name}</p><p className="text-sm capitalize text-muted">{role}</p>
        <Button variant="secondary" className="w-full" onClick={onSignOut}>Sign out</Button></div>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 border-b border-line bg-white px-4 lg:hidden"><Logo /><span className="text-lg font-bold">My Signs</span>
        <Button variant="secondary" className="ml-auto min-h-11 px-3 text-sm" onClick={onSignOut}>Sign out</Button></header>
      <main className="mx-auto max-w-4xl px-4 py-6 pb-28 lg:px-8 lg:pb-10">{children}</main>
    </div>
  </div>
}
