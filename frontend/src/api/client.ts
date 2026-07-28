import type { components, operations } from './schema'

export type EventType = components['schemas']['EventType']
export type Availability = components['schemas']['Availability']
export type Slot = components['schemas']['Slot']
export type Booking = components['schemas']['Booking']
export type ErrorCode = components['schemas']['ErrorCode']
export type CreateBookingRequest = operations['PublicBookings_create']['requestBody']['content']['application/json']
export type CreateEventTypeRequest = operations['OwnerOperations_createEventType']['requestBody']['content']['application/json']

interface ApiErrorBody {
  code?: ErrorCode
  message?: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: ErrorCode

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(`/api/v1${path}`, { ...init, headers })
  const body = (await response.json().catch(() => null)) as T | ApiErrorBody | null

  if (!response.ok) {
    const error = body as ApiErrorBody | null
    throw new ApiError(
      response.status,
      error?.code ?? 'invalid_input',
      error?.message ?? 'Не удалось выполнить запрос',
    )
  }

  return body as T
}

export function listEventTypes(signal?: AbortSignal) {
  return request<EventType[]>('/event-types', { signal })
}

export function getEventType(eventTypeId: string, signal?: AbortSignal) {
  return request<EventType>(`/event-types/${encodeURIComponent(eventTypeId)}`, { signal })
}

export function listSlots(eventTypeId: string, signal?: AbortSignal) {
  return request<Availability>(`/event-types/${encodeURIComponent(eventTypeId)}/slots`, { signal })
}

export function createBooking(data: CreateBookingRequest) {
  return request<Booking>('/bookings', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function createEventType(data: CreateEventTypeRequest) {
  return request<EventType>('/admin/event-types', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function listUpcomingBookings(signal?: AbortSignal) {
  return request<Booking[]>('/admin/bookings', { signal })
}
