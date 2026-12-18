import type { DemoRole } from './demo/types'
import { Badge, Button, Logo } from './ui'

const roleCards: { role: DemoRole; title: string; description: string; action: string }[] = [
  {
    role: 'parent',
    title: 'Parent',
    description: 'Add signs, manage your child’s sign library, and review suggestions from the teacher.',
    action: 'Continue as Parent',
  },
  {
    role: 'teacher',
    title: 'Teacher',
    description: 'Browse the shared sign library, play each sign, and suggest clarifications for the parent to review.',
    action: 'Continue as Teacher',
  },
]

export default function DemoLanding({ onContinue }: { onContinue: (role: DemoRole) => void }) {
  return <div className="min-h-dvh bg-[radial-gradient(circle_at_top_left,_#dcebe3_0,_#faf8f3_45%,_#f1ede4_100%)]">
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6 sm:px-8 lg:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo />
          <div><p className="text-xl font-bold leading-tight">My Signs</p><p className="text-sm text-muted">Home signs, shared with school</p></div>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-brand-600/30 bg-white/80 px-4 py-2 text-xs font-semibold text-brand-800 shadow-sm sm:text-sm">
          <span aria-hidden className="size-2 rounded-full bg-green-600" />Hackathon Demo Mode — No Login Required
        </span>
      </header>

      <section className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14 lg:py-14">
        <div className="space-y-6">
          <div className="space-y-4">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-brand-700">A shared space for home signs</p>
            <h1 className="max-w-xl text-4xl font-bold leading-tight text-ink sm:text-5xl">Keep your child’s home signs close — at home and in the classroom.</h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted">Record the signs your child already uses, share them privately with their teacher, and work together when a sign needs clarifying. No translation and no guesswork — just one shared library.</p>
          </div>
          <ol className="grid gap-3 text-sm sm:grid-cols-3">
            {[['01', 'Parent adds a sign'], ['02', 'Teacher suggests a clarification'], ['03', 'Parent approves or rejects']].map(([step, text]) =>
              <li key={step} className="rounded-2xl border border-line bg-white/75 p-4 shadow-sm">
                <span className="block text-xs font-bold tracking-widest text-brand-600">{step}</span>
                <span className="mt-1 block font-semibold text-ink">{text}</span>
              </li>)}
          </ol>
          <p className="max-w-xl text-sm leading-relaxed text-muted">This demo starts with a preloaded child profile and sample signs. Everything you add stays in this browser only — there is no account, server, or database.</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-xl shadow-brand-800/10 sm:p-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div><h2 className="text-2xl">Enter the demo</h2><p className="mt-1 text-sm text-muted">Choose a role. You can switch roles at any time.</p></div>
          </div>
          <div className="space-y-4">
            {roleCards.map(card => <article key={card.role} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <div className="flex items-start gap-4">
                <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-100 text-lg font-bold text-brand-800">{card.title[0]}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">{card.title}</h3><Badge>{card.role === 'parent' ? 'Add & review' : 'Browse & suggest'}</Badge></div>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{card.description}</p>
                </div>
              </div>
              <Button type="button" className="mt-4 w-full" onClick={() => onContinue(card.role)}>{card.action}</Button>
            </article>)}
          </div>
          <p className="mt-5 text-center text-xs leading-relaxed text-muted">Demo data is saved locally in your browser. Use “Reset demo data” inside the app to start fresh.</p>
        </div>
      </section>

      <footer className="border-t border-line/80 pt-5 text-center text-xs text-muted">My Signs · Hackathon demonstration · No login required</footer>
    </main>
  </div>
}
