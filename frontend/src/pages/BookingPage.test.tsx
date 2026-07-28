import { MantineProvider } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import 'dayjs/locale/ru'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BookingPage } from './BookingPage'
import { ApiError, createBooking, getEventType, listSlots } from '../api/client'

vi.mock('../api/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/client')>()
  return {
    ...original,
    getEventType: vi.fn(),
    listSlots: vi.fn(),
    createBooking: vi.fn(),
  }
})

const eventType = {
  id: 'intro-call',
  name: 'Знакомство',
  description: 'Короткая встреча',
  durationMinutes: 30,
}
const availability = {
  generatedAt: '2030-07-28T08:00:00Z',
  timeZone: 'UTC',
  windowStartsAt: '2030-07-28T00:00:00Z',
  windowEndsAt: '2030-08-11T00:00:00Z',
  slotIntervalMinutes: 30 as const,
  slots: [
    { startsAt: '2030-07-29T06:00:00Z', endsAt: '2030-07-29T06:30:00Z' },
    { startsAt: '2030-07-30T09:00:00Z', endsAt: '2030-07-30T09:30:00Z' },
  ],
}

function renderPage() {
  return render(
    <MantineProvider>
      <DatesProvider settings={{ locale: 'ru', firstDayOfWeek: 1 }}>
        <BookingPage eventTypeId="intro-call" />
      </DatesProvider>
    </MantineProvider>,
  )
}

describe('BookingPage', () => {
  beforeEach(() => {
    vi.mocked(getEventType).mockReset().mockResolvedValue(eventType)
    vi.mocked(listSlots).mockReset().mockResolvedValue(availability)
    vi.mocked(createBooking).mockReset()
  })

  it('shows only the selected day slots and disables unavailable dates', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByRole('button', { name: '06:00' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '09:00' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Выбрать дату 2030-07-28' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Выбрать дату 2030-07-30' }))

    expect(await screen.findByRole('button', { name: '09:00' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '06:00' })).not.toBeInTheDocument()
  })

  it('submits the exact slot returned by availability', async () => {
    vi.mocked(createBooking).mockResolvedValue({
      id: '5d59d260-37a5-4c4d-9571-74a4a56051ee',
      eventType,
      startsAt: availability.slots[0].startsAt,
      endsAt: availability.slots[0].endsAt,
      guestName: 'Анна Смирнова',
      guestEmail: 'anna@example.com',
    })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: '06:00' }))
    await user.type(screen.getByRole('textbox', { name: /Имя/ }), 'Анна Смирнова')
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'anna@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить 06:00' }))

    await waitFor(() => expect(createBooking).toHaveBeenCalledWith({
      eventTypeId: 'intro-call',
      startsAt: '2030-07-29T06:00:00Z',
      guestName: 'Анна Смирнова',
      guestEmail: 'anna@example.com',
    }))
    expect(await screen.findByText(/До встречи/)).toBeInTheDocument()
  })

  it('refreshes a conflicting slot without losing guest details', async () => {
    vi.mocked(createBooking).mockRejectedValue(
      new ApiError(409, 'booking_conflict', 'Slot taken'),
    )
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: '06:00' }))
    await user.type(screen.getByRole('textbox', { name: /Имя/ }), 'Анна Смирнова')
    await user.type(screen.getByRole('textbox', { name: /Email/ }), 'anna@example.com')
    await user.click(screen.getByRole('button', { name: 'Подтвердить 06:00' }))

    expect(await screen.findByText('Это время только что заняли. Выберите другой слот.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '06:00' }))
    expect(screen.getByRole('textbox', { name: /Имя/ })).toHaveValue('Анна Смирнова')
    expect(screen.getByRole('textbox', { name: /Email/ })).toHaveValue('anna@example.com')
  })
})
