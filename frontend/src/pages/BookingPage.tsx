import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Indicator,
  Loader,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { Calendar } from '@mantine/dates'
import { useForm } from '@mantine/form'
import dayjs from 'dayjs'
import {
  ApiError,
  createBooking,
  getEventType,
  listSlots,
  type Availability,
  type Booking,
  type EventType,
  type Slot,
} from '../api/client'

interface GuestForm {
  guestName: string
  guestEmail: string
}

interface BookingPageProps {
  eventTypeId: string
}

function formatDate(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(value))
}

function formatTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function dateKey(value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

function groupSlots(slots: Slot[], timeZone: string) {
  const groups = new Map<string, { label: string; slots: Slot[] }>()
  for (const slot of slots) {
    const key = dateKey(slot.startsAt, timeZone)
    const current = groups.get(key)
    groups.set(key, {
      label: current?.label ?? formatDate(slot.startsAt, timeZone),
      slots: [...(current?.slots ?? []), slot],
    })
  }
  return [...groups.entries()].map(([key, value]) => ({ key, ...value }))
}

export function BookingPage({ eventTypeId }: BookingPageProps) {
  const [eventType, setEventType] = useState<EventType | null>(null)
  const [availability, setAvailability] = useState<Availability | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)
  const [booking, setBooking] = useState<Booking | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const form = useForm<GuestForm>({
    initialValues: { guestName: '', guestEmail: '' },
    validate: {
      guestName: (value) => (value.trim() ? null : 'Введите имя'),
      guestEmail: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'Введите корректный email'),
    },
  })

  const loadAvailability = useCallback(async () => {
    const nextAvailability = await listSlots(eventTypeId)
    setAvailability(nextAvailability)
  }, [eventTypeId])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError('')
    Promise.all([
      getEventType(eventTypeId, controller.signal),
      listSlots(eventTypeId, controller.signal),
    ])
      .then(([nextEventType, nextAvailability]) => {
        if (!active) return
        setEventType(nextEventType)
        setAvailability(nextAvailability)
      })
      .catch((reason: unknown) => {
        if (!active || (reason instanceof DOMException && reason.name === 'AbortError')) return
        if (reason instanceof ApiError && reason.status === 404) {
          setError('Такого типа встречи больше нет.')
        } else {
          setError(reason instanceof ApiError ? reason.message : 'Не удалось загрузить свободное время')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [eventTypeId])

  const slotGroups = useMemo(
    () => (availability ? groupSlots(availability.slots, availability.timeZone) : []),
    [availability],
  )
  const availableDates = useMemo(() => new Set(slotGroups.map((group) => group.key)), [slotGroups])
  const selectedGroup = slotGroups.find((group) => group.key === selectedDate)

  useEffect(() => {
    if (slotGroups.length === 0) {
      setSelectedDate(null)
      setSelectedSlot(null)
      return
    }

    if (!selectedDate || !availableDates.has(selectedDate)) {
      setSelectedDate(slotGroups[0].key)
      setSelectedSlot(null)
    } else if (selectedSlot && !availability?.slots.some((slot) => slot.startsAt === selectedSlot.startsAt)) {
      setSelectedSlot(null)
    }
  }, [availability, availableDates, selectedDate, selectedSlot, slotGroups])

  const selectDate = (date: string) => {
    if (!availableDates.has(date)) return
    setSelectedDate(date)
    setSelectedSlot(null)
    setError('')
  }

  const submit = form.onSubmit(async (values) => {
    if (!selectedSlot) return
    setSubmitting(true)
    setError('')
    try {
      const result = await createBooking({
        eventTypeId,
        startsAt: selectedSlot.startsAt,
        guestName: values.guestName.trim(),
        guestEmail: values.guestEmail.trim(),
      })
      setBooking(result)
    } catch (reason) {
      if (reason instanceof ApiError && (reason.status === 409 || reason.status === 422)) {
        setSelectedSlot(null)
        setError(
          reason.status === 409
            ? 'Это время только что заняли. Выберите другой слот.'
            : 'Выбранное время больше недоступно. Список свободных слотов обновлен.',
        )
        try {
          await loadAvailability()
        } catch {
          setError('Время недоступно, а обновить список слотов не удалось. Попробуйте еще раз.')
        }
      } else {
        setError(reason instanceof ApiError ? reason.message : 'Не удалось создать запись')
      }
    } finally {
      setSubmitting(false)
    }
  })

  if (loading) {
    return (
      <Container size="lg" py={80}>
        <Group justify="center"><Loader size="lg" /></Group>
      </Container>
    )
  }

  if (!eventType || !availability) {
    return (
      <Container size="sm" py={80}>
        <Alert color="red" title="Встреча недоступна">
          <Text mb="md">{error || 'Не удалось получить данные встречи.'}</Text>
          <Anchor href="/">Вернуться к списку встреч</Anchor>
        </Alert>
      </Container>
    )
  }

  if (booking) {
    return (
      <Container size="sm" py={72}>
        <Paper withBorder radius="xl" p={{ base: 'xl', sm: 40 }} className="success-card">
          <div className="success-mark" aria-hidden="true">✓</div>
          <Badge color="teal" variant="light" mt="lg">Запись подтверждена</Badge>
          <Title order={1} mt="md">До встречи, {booking.guestName}!</Title>
          <Text c="dimmed" size="lg" mt="sm">
            Подтверждение встречи «{booking.eventType.name}» оформлено на {booking.guestEmail}.
          </Text>
          <Card withBorder radius="lg" mt="xl" p="lg">
            <Text fw={700}>{formatDate(booking.startsAt, availability.timeZone)}</Text>
            <Text size="xl" fw={800} mt={4}>
              {formatTime(booking.startsAt, availability.timeZone)}–{formatTime(booking.endsAt, availability.timeZone)}
            </Text>
            <Text c="dimmed" mt={4}>Часовой пояс: {availability.timeZone}</Text>
          </Card>
          <Button component="a" href="/" variant="light" mt="xl" size="md">
            Вернуться к типам встреч
          </Button>
        </Paper>
      </Container>
    )
  }

  return (
    <Container size="xl" py={{ base: 24, sm: 40 }}>
      <Paper withBorder radius="xl" className="booking-panel">
        <section className="booking-summary">
          <Anchor href="/" c="dimmed" size="sm">← Все встречи</Anchor>
          <Stack gap="sm" mt="xl">
            <Badge color="violet" variant="light" w="fit-content">
              {eventType.durationMinutes} минут
            </Badge>
            <Title order={2}>{eventType.name}</Title>
            <Text c="dimmed" size="sm">{eventType.description}</Text>
            <Text size="sm" c="dimmed" mt="sm">
              Часовой пояс<br /><strong>{availability.timeZone}</strong>
            </Text>
          </Stack>
        </section>

        <section className="booking-calendar" aria-label="Выбор даты">
          <Title order={3} mb="lg">Выберите дату</Title>
          {slotGroups.length === 0 ? (
            <Alert color="gray" title="Свободных слотов пока нет">
              Проверьте эту страницу позже.
            </Alert>
          ) : (
            <Calendar
              fullWidth
              defaultDate={selectedDate ?? slotGroups[0].key}
              minDate={slotGroups[0].key}
              maxDate={slotGroups.at(-1)?.key}
              getDayProps={(date) => ({
                disabled: !availableDates.has(date),
                selected: date === selectedDate,
                onClick: () => selectDate(date),
                'aria-label': `Выбрать дату ${date}`,
              })}
              renderDay={(date) => (
                <Indicator
                  size={5}
                  color="teal"
                  offset={-3}
                  disabled={!availableDates.has(date)}
                >
                  <span>{dayjs(date).date()}</span>
                </Indicator>
              )}
            />
          )}
        </section>

        <section className="booking-times" aria-label="Выбор времени">
          <Title order={3} tt="capitalize">{selectedGroup?.label ?? 'Выберите день'}</Title>
          <Text c="dimmed" size="sm" mt={4} mb="md">Доступное время</Text>

          {error && <Alert color="orange" mb="md">{error}</Alert>}

          <div className="time-list">
            {selectedGroup?.slots.map((slot) => {
              const selected = selectedSlot?.startsAt === slot.startsAt
              return (
                <Button
                  key={slot.startsAt}
                  variant={selected ? 'filled' : 'outline'}
                  color={selected ? 'violet' : 'gray'}
                  onClick={() => setSelectedSlot(slot)}
                  aria-pressed={selected}
                  fullWidth
                >
                  {formatTime(slot.startsAt, availability.timeZone)}
                </Button>
              )
            })}
          </div>

          {selectedSlot && (
            <form onSubmit={submit} className="booking-form">
              <Text fw={700} mb="sm">Контактные данные</Text>
              <Stack gap="sm">
                <TextInput
                  label="Имя"
                  placeholder="Анна Смирнова"
                  required
                  {...form.getInputProps('guestName')}
                />
                <TextInput
                  label="Email"
                  placeholder="anna@example.com"
                  type="email"
                  required
                  {...form.getInputProps('guestEmail')}
                />
                <Button type="submit" size="md" loading={submitting}>
                  Подтвердить {formatTime(selectedSlot.startsAt, availability.timeZone)}
                </Button>
              </Stack>
            </form>
          )}
        </section>
      </Paper>
    </Container>
  )
}
