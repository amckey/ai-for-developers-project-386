import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBooking, listEventTypes } from './client'

afterEach(() => vi.unstubAllGlobals())

describe('API client', () => {
  it('requests public event types from the contract route', async () => {
    const payload = [{ id: 'intro-call', name: 'Знакомство', description: '', durationMinutes: 30 }]
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(listEventTypes()).resolves.toEqual(payload)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/event-types',
      expect.objectContaining({ headers: expect.any(Headers) }),
    )
    const headers = fetchMock.mock.calls[0][1].headers as Headers
    expect(headers.get('Accept')).toBe('application/json')
  })

  it('sends the exact selected UTC start when booking', async () => {
    const booking = {
      id: '5d59d260-37a5-4c4d-9571-74a4a56051ee',
      eventType: { id: 'intro-call', name: 'Знакомство', description: '', durationMinutes: 30 },
      startsAt: '2030-07-29T06:00:00Z',
      endsAt: '2030-07-29T06:30:00Z',
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(booking), { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)

    await createBooking({
      eventTypeId: 'intro-call',
      startsAt: '2030-07-29T06:00:00Z',
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      eventTypeId: 'intro-call',
      startsAt: '2030-07-29T06:00:00Z',
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })
  })

  it('exposes status and machine-readable error code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 'booking_conflict', message: 'Slot taken' }), { status: 409 }),
    ))

    await expect(createBooking({
      eventTypeId: 'intro-call',
      startsAt: '2030-07-29T06:00:00Z',
      guestName: 'Анна',
      guestEmail: 'anna@example.com',
    })).rejects.toEqual(expect.objectContaining({ status: 409, code: 'booking_conflict' }))
  })
})
