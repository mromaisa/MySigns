import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const S = vi.hoisted(() => ({ session: null as null | { access_token: string; user: { id: string } } }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: S.session } }),
  onAuthStateChange: (cb: any) => { setTimeout(() => cb('SIGNED_IN', S.session), 0); return { data: { subscription: { unsubscribe() {} } } } },
  signOut: async () => {}, signInWithPassword: async () => ({}), signUp: async () => ({}) } }) }))
import App from '../src/App'
import { formatCode, parseInvite } from '../src/invite'

const as = (r: 'parent' | 'teacher') => { S.session = { access_token: 'tok-' + r, user: { id: r } } }
const click = (n: HTMLElement) => fireEvent.click(n)
const btn = (name: RegExp | string) => screen.findByRole('button', { name })
afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear() })
let token = ''

describe('My Signs frontend against the real backend', () => {
  it('parent sees child and signs, plays a video, creates an invitation', async () => {
    as('parent'); render(<App />)
    expect(await screen.findByText('Sam')).toBeTruthy()
    click(await btn(/Water/))
    expect(await screen.findByRole('heading', { name: 'Water' })).toBeTruthy()
    await waitFor(() => expect(document.querySelector('video')?.getAttribute('src')).toContain('/storage/v1/object/sign/'))
    click(await btn(/share & review/i))
    click(await btn(/create invitation link/i))
    const link = (await screen.findByLabelText('Invitation link')) as HTMLInputElement
    const code = (await screen.findByLabelText('Invitation code')) as HTMLInputElement
    expect(link.value).toContain('#invite=')
    expect(code.value).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/)
    expect(await screen.findByTitle('Invitation QR code')).toBeTruthy()
    token = link.value.split('#invite=')[1]
  })
  it('teacher connects with the invitation code, searches by alias, sends a suggestion', async () => {
    as('teacher'); render(<App />)
    expect(await screen.findByText(/no shared dictionaries/i)).toBeTruthy()
    click(await btn(/^connect$/i))
    fireEvent.change(await screen.findByLabelText(/invitation link or code/i), { target: { value: token.slice(0, 4) + '-' + token.slice(4, 8).toLowerCase() + ' ' + token.slice(8) } })
    click(await btn(/connect child/i))
    expect(await screen.findByText(/invitation accepted/i)).toBeTruthy()
    expect(await btn(/Banana/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^connect$/i })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Share & review/ })).toBeNull()
    fireEvent.change(await screen.findByLabelText(/word or meaning/i), { target: { value: 'drink' } })
    click(screen.getByRole('button', { name: /^search$/i }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /Banana/ })).toBeNull())
    click(await btn(/Water/))
    fireEvent.change(await screen.findByLabelText('Suggested meaning'), { target: { value: 'Juice' } })
    click(screen.getByRole('button', { name: /send suggestion/i }))
    expect(await screen.findByText(/sent to the parent/i)).toBeTruthy()
    click(await btn(/my suggestions/i))
    expect(await screen.findByText('Pending')).toBeTruthy()
  })
  it('parent approves the suggestion and the dictionary updates', async () => {
    as('parent'); render(<App />)
    click(await btn(/share & review/i))
    click(await btn(/approve & update/i))
    click(await btn(/^dictionary$/i))
    expect(await btn(/Juice/)).toBeTruthy()
    cleanup(); as('teacher'); render(<App />)
    click(await btn(/my suggestions/i))
    expect(await screen.findByText('Approved')).toBeTruthy()
  })
  it('revoking removes the teacher’s access', async () => {
    as('parent'); render(<App />)
    click(await btn(/share & review/i))
    click(await btn(/revoke access/i)); click(await btn(/confirm revoke/i))
    await waitFor(() => expect(screen.queryByText('Tina')).toBeNull())
    cleanup(); as('teacher'); render(<App />)
    expect(await screen.findByText(/no shared dictionaries/i)).toBeTruthy()
  })
  it('teacher accepts an invitation link through the deep link', async () => {
    as('parent'); render(<App />)
    click(await btn(/share & review/i))
    click(await btn(/create invitation link/i))
    const link = (await screen.findByLabelText('Invitation link')) as HTMLInputElement
    token = link.value.split('#invite=')[1]
    cleanup(); as('teacher'); sessionStorage.setItem('invite', token); render(<App />)
    expect(await screen.findByText(/invitation accepted/i)).toBeTruthy()
    expect(await screen.findByText('Sam')).toBeTruthy()
  })
  it('parses invitation links and codes', () => {
    expect(parseInvite('https://app.test/#invite=ABCDEFGHJKLM')).toBe('ABCDEFGHJKLM')
    expect(parseInvite('/#invite=ABCDEFGHJKLM')).toBe('ABCDEFGHJKLM')
    expect(parseInvite('abcd-efgh jklm')).toBe('abcd-efgh jklm')
    expect(parseInvite('https://app.test/')).toBe('')
    expect(formatCode('abcd-efghjklm')).toBe('ABCD-EFGH-JKLM')
  })
})
