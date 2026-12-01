import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LandingStats } from './landing-stats'

describe('LandingStats', () => {
  it('renders zero counts without NaN', () => {
    render(
      <LandingStats stats={{ availableCount: 0, forRentCount: 0, customerCount: 0 }} />,
    )
    expect(screen.getByText('Available properties')).toBeInTheDocument()
    expect(screen.getByText('For rent')).toBeInTheDocument()
    expect(screen.getByText('Happy customers')).toBeInTheDocument()
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument()
    expect(screen.getAllByText('0')).toHaveLength(3)
  })

  it('renders real counts', () => {
    render(<LandingStats stats={{ availableCount: 4, forRentCount: 2, customerCount: 17 }} />)
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('17')).toBeInTheDocument()
  })
})
