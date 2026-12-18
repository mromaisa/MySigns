export const INVITE_KEY = 'invite'

export function parseInvite(input: string): string {
  const raw = input.trim()
  if (!raw) return ''
  if (/^#?invite=/i.test(raw)) return (new URLSearchParams(raw.replace(/^#/, '')).get('invite') ?? '').trim()
  let url: URL | null = null
  try { url = new URL(raw) } catch {
    if (raw.startsWith('/') || raw.startsWith('?')) {
      try { url = new URL(raw, location.origin) } catch {}
    }
  }
  if (url) {
    const hash = new URLSearchParams(url.hash.replace(/^#/, '')).get('invite')
    if (hash) return hash.trim()
    const query = url.searchParams.get('invite')
    if (query) return query.trim()
    return ''
  }
  return raw
}

export function formatCode(token: string): string {
  const clean = token.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  return clean.match(/.{1,4}/g)?.join('-') ?? clean
}

export function inviteLink(token: string): string {
  return `${location.origin}/#invite=${encodeURIComponent(token)}`
}

export function storeInvite(token: string): void {
  localStorage.setItem(INVITE_KEY, token)
}

export function storedInvite(): string {
  return localStorage.getItem(INVITE_KEY) || sessionStorage.getItem(INVITE_KEY) || ''
}

export function clearInvite(): void {
  localStorage.removeItem(INVITE_KEY)
  sessionStorage.removeItem(INVITE_KEY)
}
