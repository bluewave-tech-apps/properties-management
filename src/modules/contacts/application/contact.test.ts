import { describe, it, expect } from 'vitest'
import { submitContactMessage, InMemoryContactMessageRepository } from './submit-contact-message'

const valid = { name: 'Ada', email: 'ada@example.com', message: 'Hello there' }

describe('submitContactMessage', () => {
  it('persists valid message', async () => {
    const repo = new InMemoryContactMessageRepository()
    const r = await submitContactMessage(repo, valid)
    expect(r.ok).toBe(true)
    expect(repo.saved).toHaveLength(1)
  })
  it('rejects invalid email, nothing persisted', async () => {
    const repo = new InMemoryContactMessageRepository()
    const r = await submitContactMessage(repo, { ...valid, email: 'nope' })
    expect(r.ok).toBe(false)
    expect(repo.saved).toHaveLength(0)
  })
  it('rejects empty message', async () => {
    const repo = new InMemoryContactMessageRepository()
    expect((await submitContactMessage(repo, { ...valid, message: '  ' })).ok).toBe(false)
    expect(repo.saved).toHaveLength(0)
  })
  it('rejects empty name', async () => {
    const repo = new InMemoryContactMessageRepository()
    expect((await submitContactMessage(repo, { ...valid, name: '' })).ok).toBe(false)
  })
})
