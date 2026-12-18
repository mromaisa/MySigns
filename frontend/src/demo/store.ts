import { useSyncExternalStore } from 'react'
import type { Suggestion } from '../lib'
import { getMediaUrl, removeUpload, resetMedia, saveUpload } from './media'
import { seedState } from './seed'
import type {
  DemoFilters,
  DemoRole,
  DemoSign,
  DemoState,
  ReviewInput,
  SignInput,
  StoredSuggestion,
  SuggestionInput,
} from './types'

const STATE_KEY = 'my-signs-demo-v1'
const ROLE_KEY = 'my-signs-demo-role'
const GROUPS = ['body', 'hand', 'movement', 'orientation'] as const
const MAX_VIDEO_BYTES = 25 * 1024 * 1024

let state: DemoState | null = null
let revision = 0
const listeners = new Set<() => void>()

function isState(value: unknown): value is DemoState {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<DemoState>
  return candidate.schema === 1
    && !!candidate.child
    && typeof candidate.child.id === 'string'
    && typeof candidate.child.display_name === 'string'
    && Array.isArray(candidate.signs)
    && Array.isArray(candidate.suggestions)
}

function readState(): DemoState {
  if (state) return state
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (isState(parsed)) {
        state = parsed
        return state
      }
    }
  } catch {
    state = null
  }
  state = seedState()
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)) } catch {
    return state
  }
  return state
}

function commit(next: DemoState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(next))
  } catch {
    throw new Error('This browser could not save the demo data. Check that local storage is available.')
  }
  state = next
  revision += 1
  listeners.forEach(listener => listener())
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getDemoRevision(): number {
  return revision
}

export function useDemoRevision(): number {
  return useSyncExternalStore(subscribe, getDemoRevision, getDemoRevision)
}

export function getActiveRole(): DemoRole | null {
  try {
    const value = sessionStorage.getItem(ROLE_KEY)
    return value === 'parent' || value === 'teacher' ? value : null
  } catch {
    return null
  }
}

export function setActiveRole(role: DemoRole): void {
  try { sessionStorage.setItem(ROLE_KEY, role) } catch { return }
}

export function getDemoChild() {
  return readState().child
}

function newestFirst(a: DemoSign, b: DemoSign) {
  return b.created_at.localeCompare(a.created_at)
}

export function listSigns(childId: string, role: DemoRole): DemoSign[] {
  return readState().signs
    .filter(sign => sign.child_id === childId && (role === 'parent' || sign.status === 'active'))
    .slice()
    .sort(newestFirst)
}

export function searchSigns(childId: string, role: DemoRole, filters: DemoFilters): DemoSign[] {
  const q = (filters.q ?? '').trim().toLowerCase()
  const category = (filters.category ?? '').trim()
  const exact = Boolean(filters.exact)
  const wanted = Object.fromEntries(
    GROUPS.map(group => [group, (filters[group] ?? []).filter(value => value !== 'unknown')]),
  ) as Record<(typeof GROUPS)[number], string[]>

  const scored = listSigns(childId, role).filter(sign => {
    const meaning = sign.meaning.toLowerCase()
    const aliases = sign.aliases.map(alias => alias.toLowerCase())
    const partial = [meaning, ...aliases].some(value => q !== '' && value.includes(q))
    if (q && !partial) return false
    if (category && sign.category !== category) return false
    let misses = false
    for (const group of GROUPS) {
      const options = wanted[group]
      if (!options.length) continue
      const have = (sign.features[group] ?? []).filter(value => value !== 'unknown')
      if (have.some(value => options.includes(value))) continue
      if (have.length) misses = true
    }
    return !(exact && misses)
  }).map(sign => {
    const meaning = sign.meaning.toLowerCase()
    const aliases = sign.aliases.map(alias => alias.toLowerCase())
    const partial = [meaning, ...aliases].some(value => q !== '' && value.includes(q))
    const hits = GROUPS.reduce((count, group) => {
      const options = wanted[group]
      if (!options.length) return count
      const have = (sign.features[group] ?? []).filter(value => value !== 'unknown')
      return have.some(value => options.includes(value)) ? count + 1 : count
    }, 0)
    return {
      sign,
      score: [
        Number(q !== '' && meaning === q),
        Number(q !== '' && aliases.includes(q)),
        Number(q !== '' && partial),
        Number(category !== ''),
        hits,
      ],
    }
  })

  return scored.sort((a, b) => {
    for (let index = 0; index < a.score.length; index++) {
      if (a.score[index] !== b.score[index]) return b.score[index] - a.score[index]
    }
    return b.sign.created_at.localeCompare(a.sign.created_at) || b.sign.updated_at.localeCompare(a.sign.updated_at)
  }).map(item => item.sign)
}

function cleanFeatures(features: Record<string, string[]>) {
  return Object.fromEntries(
    GROUPS.map(group => [group, [...new Set((features[group] ?? []).map(value => value.trim()).filter(Boolean))]]),
  )
}

function cleanSignInput(input: SignInput): SignInput {
  const meaning = input.meaning.trim()
  const category = input.category.trim()
  if (!meaning) throw new Error('Enter a meaning for the sign.')
  if (!category) throw new Error('Enter a category for the sign.')
  return {
    meaning,
    category,
    context: input.context.trim(),
    aliases: [...new Set(input.aliases.map(alias => alias.trim()).filter(Boolean))],
    features: cleanFeatures(input.features),
    status: input.status === 'retired' ? 'retired' : 'active',
  }
}

function nextId(prefix: string) {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${prefix}-${random}`
}

export async function createSign(
  childId: string,
  input: SignInput,
  clip: { blob: Blob; duration: number },
): Promise<{ sign: DemoSign; videoPersisted: boolean }> {
  const clean = cleanSignInput(input)
  if (clip.blob.size === 0) throw new Error('Record or choose a video first.')
  if (clip.blob.size > MAX_VIDEO_BYTES) throw new Error('Video must be 25 MB or smaller for the demo.')
  const current = readState()
  const mediaId = nextId('video')
  const now = new Date().toISOString()
  const sign: DemoSign = {
    id: nextId('sign'),
    child_id: childId,
    ...clean,
    media: { kind: 'upload', id: mediaId },
    duration: clip.duration,
    created_at: now,
    updated_at: now,
    version: 1,
  }
  const videoPersisted = await saveUpload(mediaId, clip.blob)
  try {
    commit({ ...current, signs: [...current.signs, sign] })
  } catch (error) {
    await removeUpload(mediaId)
    throw error
  }
  return { sign, videoPersisted }
}

export function updateSign(signId: string, input: SignInput): DemoSign {
  const current = readState()
  const existing = current.signs.find(sign => sign.id === signId)
  if (!existing) throw new Error('Sign not found.')
  const clean = cleanSignInput(input)
  const updated: DemoSign = {
    ...existing,
    ...clean,
    updated_at: new Date().toISOString(),
    version: existing.version + 1,
  }
  commit({ ...current, signs: current.signs.map(sign => sign.id === signId ? updated : sign) })
  return updated
}

export async function deleteSign(signId: string): Promise<void> {
  const current = readState()
  const existing = current.signs.find(sign => sign.id === signId)
  if (!existing) throw new Error('Sign not found.')
  commit({
    ...current,
    signs: current.signs.filter(sign => sign.id !== signId),
    suggestions: current.suggestions.filter(suggestion => suggestion.sign_id !== signId),
  })
  if (existing.media?.kind === 'upload') await removeUpload(existing.media.id)
}

export function getSignMediaUrl(signId: string): Promise<string | null> {
  const sign = readState().signs.find(item => item.id === signId)
  if (!sign?.media) return Promise.resolve(null)
  return getMediaUrl(sign.media)
}

function publicSuggestion(item: StoredSuggestion, current: DemoState): Suggestion | null {
  const sign = current.signs.find(signItem => signItem.id === item.sign_id)
  if (!sign) return null
  return {
    id: item.id,
    sign_id: item.sign_id,
    teacher_name: item.teacher_name,
    meaning: item.meaning || null,
    context: item.context || null,
    note: item.note || null,
    status: item.status,
    created_at: item.created_at,
    reviewed_at: item.reviewed_at,
    current_meaning: sign.meaning,
    current_context: sign.context,
  }
}

export function listReviewSuggestions(childId: string, scope: 'pending' | 'all' = 'all'): Suggestion[] {
  const current = readState()
  const signIds = new Set(current.signs.filter(sign => sign.child_id === childId).map(sign => sign.id))
  return current.suggestions
    .filter(item => signIds.has(item.sign_id) && (scope === 'all' || item.status === 'pending'))
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(item => publicSuggestion(item, current))
    .filter((item): item is Suggestion => item !== null)
}

export function listMySuggestions(childId: string, scope: 'pending' | 'all' = 'all'): Suggestion[] {
  const current = readState()
  const signIds = new Set(current.signs.filter(sign => sign.child_id === childId).map(sign => sign.id))
  return current.suggestions
    .filter(item => signIds.has(item.sign_id) && (scope === 'all' || item.status === 'pending'))
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(item => publicSuggestion(item, current))
    .filter((item): item is Suggestion => item !== null)
}

export function submitSuggestion(signId: string, input: SuggestionInput): Suggestion {
  const current = readState()
  const sign = current.signs.find(item => item.id === signId)
  if (!sign) throw new Error('Sign not found.')
  const meaning = (input.meaning ?? '').trim()
  const context = (input.context ?? '').trim()
  const note = (input.note ?? '').trim()
  if (!meaning && !context) throw new Error('Suggest a meaning or context.')
  const item: StoredSuggestion = {
    id: nextId('sug'),
    sign_id: signId,
    teacher_id: 'demo-teacher',
    teacher_name: 'Demo Teacher',
    meaning,
    context,
    note,
    status: 'pending',
    created_at: new Date().toISOString(),
    reviewed_at: null,
  }
  commit({ ...current, suggestions: [...current.suggestions, item] })
  return publicSuggestion(item, { ...current, suggestions: [...current.suggestions, item] }) as Suggestion
}

export function reviewSuggestion(id: string, input: ReviewInput): { status: 'accepted' | 'rejected'; sign: DemoSign } {
  const current = readState()
  const suggestion = current.suggestions.find(item => item.id === id)
  if (!suggestion || suggestion.status !== 'pending') throw new Error('This suggestion has already been reviewed.')
  const sign = current.signs.find(item => item.id === suggestion.sign_id)
  if (!sign) throw new Error('The sign for this suggestion no longer exists.')
  const now = new Date().toISOString()
  let updatedSign = sign
  if (input.accept) {
    const meaning = (input.meaning ?? '').trim() || sign.meaning
    const context = (input.context ?? '').trim() || sign.context
    updatedSign = { ...sign, meaning, context, updated_at: now, version: sign.version + 1 }
  }
  const status = input.accept ? 'accepted' : 'rejected'
  commit({
    ...current,
    signs: current.signs.map(item => item.id === sign.id ? updatedSign : item),
    suggestions: current.suggestions.map(item => item.id === id ? { ...item, status, reviewed_at: now } : item),
  })
  return { status, sign: updatedSign }
}

function safeRemove(storage: Storage, key: string) {
  try { storage.removeItem(key) } catch { return }
}

export async function resetDemoData(): Promise<void> {
  safeRemove(localStorage, STATE_KEY)
  safeRemove(sessionStorage, ROLE_KEY)
  state = null
  await resetMedia()
  revision += 1
  listeners.forEach(listener => listener())
}
