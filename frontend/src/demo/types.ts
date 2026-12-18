import type { Child, Sign } from '../lib'

export type DemoRole = 'parent' | 'teacher'

export type DemoMedia =
  | { kind: 'sample'; variant: number }
  | { kind: 'upload'; id: string }

export type DemoSign = Sign & {
  child_id: string
  media: DemoMedia | null
  duration: number
  created_at: string
  updated_at: string
  version: number
}

export type StoredSuggestion = {
  id: string
  sign_id: string
  teacher_id: string
  teacher_name: string
  meaning: string
  context: string
  note: string
  status: 'pending' | 'accepted' | 'rejected'
  created_at: string
  reviewed_at: string | null
}

export type DemoState = {
  schema: 1
  child: Child
  signs: DemoSign[]
  suggestions: StoredSuggestion[]
}

export type DemoFilters = {
  q?: string
  category?: string
  exact?: boolean
  body?: string[]
  hand?: string[]
  movement?: string[]
  orientation?: string[]
}

export type SignInput = {
  meaning: string
  category: string
  context: string
  aliases: string[]
  features: Record<string, string[]>
  status: string
}

export type SuggestionInput = {
  meaning?: string
  context?: string
  note?: string
}

export type ReviewInput = {
  accept: boolean
  meaning?: string
  context?: string
}
