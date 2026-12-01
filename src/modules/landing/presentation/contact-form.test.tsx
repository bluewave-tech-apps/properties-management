import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ContactForm } from './contact-form'
import { submitContactMessageFn } from '@/modules/contacts/interface/server-fns'

vi.mock('@/modules/contacts/interface/server-fns', () => ({ submitContactMessageFn: vi.fn() }))
const submit = vi.mocked(submitContactMessageFn)

beforeEach(() => submit.mockReset())

describe('ContactForm', () => {
  it('blocks invalid email and empty message without calling the server', async () => {
    const user = userEvent.setup()
    render(<ContactForm />)
    await user.click(screen.getByRole('button', { name: /send message/i }))
    await waitFor(() => expect(screen.getByText(/valid email is required/i)).toBeInTheDocument())
    expect(screen.getByText(/message is required/i)).toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()
  })

  it('submits valid values', async () => {
    submit.mockResolvedValue({ ok: true, value: { id: 'm1', name: 'Ada', email: 'ada@example.com', createdAt: '2024-01-01T00:00:00.000Z' } })
    const user = userEvent.setup()
    render(<ContactForm />)
    await user.type(screen.getByLabelText(/^Name$/), 'Ada')
    await user.type(screen.getByLabelText(/^Email$/), 'ada@example.com')
    await user.type(screen.getByLabelText(/^Message$/), 'Hello')
    await user.click(screen.getByRole('button', { name: /send message/i }))
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1))
  })
})
