import { useState } from 'react'
import DemoDashboard from './DemoDashboard'
import DemoLanding from './DemoLanding'
import { getActiveRole, resetDemoData, setActiveRole } from './demo/store'
import type { DemoRole } from './demo/types'

export default function App() {
  const [role, setRole] = useState<DemoRole | null>(() => getActiveRole())

  function enter(next: DemoRole) {
    setActiveRole(next)
    setRole(next)
  }

  async function reset() {
    await resetDemoData()
    setRole(null)
  }

  if (!role) return <DemoLanding onContinue={enter} />
  return <DemoDashboard key={role} role={role} onSwitchRole={enter} onReset={reset} />
}
