import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PropertyForm } from './property-form'

describe('PropertyForm', () => {
  it('blocks empty title and negative price', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<PropertyForm onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: /save property/i }))
    await waitFor(() => expect(screen.getByText(/title is required/i)).toBeInTheDocument())
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits valid values with parsed numbers', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<PropertyForm onSubmit={onSubmit} />)
    await user.type(screen.getByLabelText('Title'), 'New Home')
    await user.clear(screen.getByLabelText(/price/i))
    await user.type(screen.getByLabelText(/price/i), '150000')
    await user.click(screen.getByRole('button', { name: /save property/i }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0].priceCents).toBe(150000)
  })
})
