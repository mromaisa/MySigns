const env = import.meta.env

export const API = env.VITE_API_URL || 'http://localhost:8000'

export function getDemoRole(): 'parent' | 'teacher' {
  return localStorage.getItem('demo_role') === 'teacher' ? 'teacher' : 'parent'
}

export function setDemoRole(role: 'parent' | 'teacher') {
  localStorage.setItem('demo_role', role)
}

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(API + path, {
    method,
    headers: {
      'X-Demo-Role': getDemoRole(),
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    throw Object.assign(new Error(typeof data.detail === 'string' ? data.detail : 'Request failed'), { status: r.status })
  }
  return data
}

export const mySuggestions = (cid: string) => api<Suggestion[]>(`/children/${cid}/suggestions/mine`)

export async function upload(path: string, form: FormData, onProgress: (n: number) => void) {
  return new Promise<void>((ok, fail) => {
    const x = new XMLHttpRequest()
    x.open('POST', API + path)
    x.setRequestHeader('X-Demo-Role', getDemoRole())
    x.upload.onprogress = e => onProgress(Math.round((e.loaded / e.total) * 100))
    x.onload = () => (x.status < 300 ? ok() : fail(new Error('Upload failed. Press Save to retry.')))
    x.onerror = () => fail(new Error('Network error. Press Save to retry.'))
    x.send(form)
  })
}

export const FEATURES: Record<string, string[]> = {
  body: ['head', 'face', 'chest', 'arms', 'unknown'],
  hand: ['open_hand', 'fist', 'pointing', 'pinch', 'unknown'],
  movement: ['tap', 'circle', 'up_down', 'side_to_side', 'still', 'unknown'],
  orientation: ['palm_up', 'palm_down', 'palm_in', 'palm_out', 'unknown'],
}

export type Sign = {
  id: string
  meaning: string
  category: string
  context: string
  status: string
  aliases: string[]
  features: Record<string, string[]>
}
export type Child = { id: string; display_name: string }
export type User = { id: string; name: string; role: 'parent' | 'teacher' }
export type Suggestion = {
  id: string
  sign_id: string
  teacher_name?: string | null
  meaning: string | null
  context: string | null
  note: string | null
  status: 'pending' | 'accepted' | 'rejected'
  created_at: string
  reviewed_at: string | null
  current_meaning: string
  current_context: string
}