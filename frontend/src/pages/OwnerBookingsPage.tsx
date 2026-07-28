import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { ApiError, listUpcomingBookings, type Booking } from '../api/client'

const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function OwnerBookingsPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback((signal?: AbortSignal) => {
    setBookings(null)
    setError('')
    listUpcomingBookings(signal)
      .then(setBookings)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === 'AbortError') return
        setError(reason instanceof ApiError ? reason.message : 'Не удалось загрузить встречи')
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  return (
    <Container size="lg" py={48}>
      <Group justify="space-between" align="end" mb="xl">
        <div>
          <Text tt="uppercase" fw={700} size="sm" c="violet.7">Календарь владельца</Text>
          <Title order={1} mt={4}>Предстоящие встречи</Title>
          <Text c="dimmed" mt="xs">Время показано в часовом поясе браузера: {localTimeZone}</Text>
        </div>
        <Button component="a" href="/admin/event-types/new">Создать тип встречи</Button>
      </Group>

      <Alert color="yellow" variant="light" mb="xl" title="Учебная версия">
        Административные страницы доступны без авторизации согласно границам первой версии.
      </Alert>

      {bookings === null && !error && <Group justify="center" py={80}><Loader size="lg" /></Group>}

      {error && (
        <Alert color="red" title="Не получилось загрузить встречи">
          <Text mb="sm">{error}</Text>
          <Button color="red" variant="light" onClick={() => load()}>Попробовать снова</Button>
        </Alert>
      )}

      {bookings?.length === 0 && (
        <Card withBorder radius="lg" p={40} className="empty-card">
          <Title order={3}>Встреч пока нет</Title>
          <Text c="dimmed" mt="xs">Новые записи гостей появятся здесь в хронологическом порядке.</Text>
        </Card>
      )}

      {bookings && bookings.length > 0 && (
        <Stack gap="md">
          {bookings.map((booking) => (
            <Card key={booking.id} withBorder radius="lg" p="lg" className="booking-card">
              <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="lg">
                <div>
                  <Badge variant="light" color="indigo" mb="sm">{booking.eventType.durationMinutes} минут</Badge>
                  <Title order={3}>{booking.eventType.name}</Title>
                </div>
                <div>
                  <Text size="sm" c="dimmed" fw={600}>НАЧАЛО</Text>
                  <Text fw={700} mt={4}>{formatDateTime(booking.startsAt)}</Text>
                  <Text size="sm" c="dimmed" mt={4}>до {formatDateTime(booking.endsAt)}</Text>
                </div>
                <div>
                  <Text size="sm" c="dimmed" fw={600}>ГОСТЬ</Text>
                  <Text fw={700} mt={4}>{booking.guestName}</Text>
                  <Text component="a" href={`mailto:${booking.guestEmail}`} c="violet.7" mt={4}>
                    {booking.guestEmail}
                  </Text>
                </div>
              </SimpleGrid>
            </Card>
          ))}
        </Stack>
      )}
    </Container>
  )
}
