import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEventType, listUpcomingBookings } from '../api/client'
import { NewEventTypePage } from './NewEventTypePage'
import { OwnerBookingsPage } from './OwnerBookingsPage'

vi.mock('../api/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/client')>()
  return {
    ...original,
    createEventType: vi.fn(),
    listUpcomingBookings: vi.fn(),
  }
})

function renderWithProviders(element: React.ReactNode) {
  return render(<MantineProvider>{element}</MantineProvider>)
}

describe('owner pages', () => {
  beforeEach(() => {
    vi.mocked(createEventType).mockReset()
    vi.mocked(listUpcomingBookings).mockReset()
  })

  it('renders upcoming bookings from all event types', async () => {
    vi.mocked(listUpcomingBookings).mockResolvedValue([{
      id: '5d59d260-37a5-4c4d-9571-74a4a56051ee',
      eventType: { id: 'intro-call', name: 'Знакомство', description: '', durationMinutes: 30 },
      startsAt: '2030-07-29T06:00:00Z',
      endsAt: '2030-07-29T06:30:00Z',
      guestName: 'Анна Смирнова',
      guestEmail: 'anna@example.com',
    }])

    renderWithProviders(<OwnerBookingsPage />)

    expect(await screen.findByText('Знакомство')).toBeInTheDocument()
    expect(screen.getByText('Анна Смирнова')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'anna@example.com' })).toHaveAttribute('href', 'mailto:anna@example.com')
  })

  it('validates and creates an event type', async () => {
    const created = {
      id: 'architecture-review',
      name: 'Архитектурная консультация',
      description: 'Разбор архитектуры',
      durationMinutes: 60,
    }
    vi.mocked(createEventType).mockResolvedValue(created)
    const user = userEvent.setup()
    renderWithProviders(<NewEventTypePage />)

    await user.type(screen.getByRole('textbox', { name: /Идентификатор/ }), created.id)
    await user.type(screen.getByRole('textbox', { name: /Название/ }), created.name)
    await user.type(screen.getByRole('textbox', { name: /Описание/ }), created.description)
    const duration = screen.getByRole('textbox', { name: /Длительность/ })
    await user.clear(duration)
    await user.type(duration, '60')
    await user.click(screen.getByRole('button', { name: 'Создать тип встречи' }))

    expect(await screen.findByText('Тип встречи создан')).toBeInTheDocument()
    expect(createEventType).toHaveBeenCalledWith(created)
  })
})
