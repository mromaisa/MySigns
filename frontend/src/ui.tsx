import { ButtonHTMLAttributes, ReactNode } from 'react'
export const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ')

export const Spinner = () => <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
export const Loading = ({ text = 'Loading…' }: { text?: string }) => <p role="status" className="flex items-center gap-2 py-6 text-muted"><Spinner />{text}</p>

export function Button({ variant = 'primary', busy, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; busy?: boolean }) {
  return <button {...p} disabled={p.disabled || busy} className={cx('btn', 'btn-' + variant, className)}>{busy && <Spinner />}{children}</button>
}
const tones = { error: 'border-red-300 bg-red-50 text-red-900', success: 'border-green-300 bg-green-50 text-green-900', info: 'border-brand-600 bg-brand-50 text-brand-800' }
export const Alert = ({ kind = 'info', children }: { kind?: keyof typeof tones; children: ReactNode }) =>
  <div role={kind === 'error' ? 'alert' : 'status'} className={cx('rounded-xl border px-4 py-3 text-sm font-medium', tones[kind])}>{children}</div>

const badgeTones = { neutral: 'bg-slate-100 text-slate-800', warn: 'bg-amber-100 text-amber-900', success: 'bg-green-100 text-green-900', danger: 'bg-red-100 text-red-900' }
export const Badge = ({ children, warn, tone }: { children: ReactNode; warn?: boolean; tone?: keyof typeof badgeTones }) =>
  <span className={cx('inline-block rounded-full px-3 py-1 text-xs font-semibold', badgeTones[tone ?? (warn ? 'warn' : 'neutral')])}>{children}</span>
export const Field = ({ label, children }: { label: string; children: ReactNode }) =>
  <label className="block"><span className="mb-1 block text-sm font-semibold">{label}</span>{children}</label>
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) =>
  <div className="card text-center py-10"><h3>{title}</h3>{children && <p className="mx-auto mt-2 max-w-sm text-muted">{children}</p>}</div>
export const Logo = () => <span aria-hidden className="grid size-10 place-items-center rounded-xl bg-brand-700 text-lg font-bold text-white">MS</span>
export const Avatar = ({ name, big }: { name: string; big?: boolean }) =>
  <span aria-hidden className={cx('grid shrink-0 place-items-center rounded-full bg-brand-100 font-bold text-brand-800', big ? 'size-14 text-xl' : 'size-8 text-sm')}>{name[0]?.toUpperCase()}</span>
