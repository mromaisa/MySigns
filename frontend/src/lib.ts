import { createClient } from '@supabase/supabase-js'
const env = import.meta.env
export const supabase = createClient(env.VITE_SUPABASE_URL || 'http://localhost:54321', env.VITE_SUPABASE_ANON_KEY || 'missing-key')
export const API = env.VITE_API_URL || 'http://localhost:8000'
export const token = async () => (await supabase.auth.getSession()).data.session?.access_token ?? ''
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(typeof data.detail === 'string' ? data.detail : 'Request failed'), { status: r.status })
  return data
}
export const mySuggestions = (cid: string) => api<Suggestion[]>(`/children/${cid}/suggestions/mine`)
export async function upload(path: string, form: FormData, onProgress: (n: number) => void) {
  const auth = await token()
  return new Promise<void>((ok, fail) => {
    const x = new XMLHttpRequest()
    x.open('POST', API + path); x.setRequestHeader('Authorization', `Bearer ${auth}`)
    x.upload.onprogress = e => onProgress(Math.round((e.loaded / e.total) * 100))
    x.onload = () => x.status < 300 ? ok() : fail(new Error('Upload failed. Press Save to retry.'))
    x.onerror = () => fail(new Error('Network error. Press Save to retry.'))
    x.send(form)
  })
}
export const FEATURES: Record<string, string[]> = {
  body: ['head', 'face', 'chest', 'arms', 'unknown'], hand: ['open_hand', 'fist', 'pointing', 'pinch', 'unknown'],
  movement: ['tap', 'circle', 'up_down', 'side_to_side', 'still', 'unknown'], orientation: ['palm_up', 'palm_down', 'palm_in', 'palm_out', 'unknown'],
}
export type Sign = { id: string; meaning: string; category: string; context: string; status: string; aliases: string[]; features: Record<string, string[]> }
export type Child = { id: string; display_name: string }
export type User = { name: string; role: 'parent' | 'teacher' }
export type Suggestion = { id: string; sign_id: string; meaning: string | null; context: string | null; note: string | null; status: 'pending' | 'accepted' | 'rejected'; created_at: string; reviewed_at: string | null; current_meaning: string; current_context: string }
