import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Group,
  NativeSelect,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { ApiError, listEventTypes, type EventType } from '../api/client'

type DurationFilter = 'all' | 'up-to-30' | '31-to-60' | 'over-60'

export function EventTypesPage() {
  const [eventTypes, setEventTypes] = useState<EventType[] | null>(null)
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all')
  const [error, setError] = useState('')

  const visibleEventTypes = eventTypes?.filter((eventType) => {
    if (durationFilter === 'up-to-30') return eventType.durationMinutes <= 30
    if (durationFilter === '31-to-60') return eventType.durationMinutes > 30 && eventType.durationMinutes <= 60
    if (durationFilter === 'over-60') return eventType.durationMinutes > 60
    return true
  })

  const load = useCallback((signal?: AbortSignal) => {
    setError('')
    setEventTypes(null)
    listEventTypes(signal)
      .then((items) => setEventTypes(
        [...items].sort((left, right) =>
          left.durationMinutes - right.durationMinutes || left.name.localeCompare(right.name, 'ru'),
        ),
      ))
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === 'AbortError') return
        setError(reason instanceof ApiError ? reason.message : 'Не удалось загрузить типы встреч')
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  return (
    <>
      <section className="hero-section">
        <Container size="lg" py={72}>
          <Badge variant="light" color="violet" size="lg" mb="md">
            Запись на встречу за пару минут
          </Badge>
          <Title order={1} className="hero-title">
            Найдите удобное время для встречи
          </Title>
          <Text size="xl" c="dimmed" maw={650} mt="md">
            Выберите формат, посмотрите свободные слоты на ближайшие 14 дней и подтвердите запись.
          </Text>
        </Container>
      </section>

      <Container size="lg" py={48}>
        <Group justify="space-between" align="end" mb="xl">
          <div>
            <Text tt="uppercase" fw={700} size="sm" c="violet.7" mb={4}>
              Форматы встреч
            </Text>
            <Title order={2}>Что обсудим?</Title>
          </div>
          {eventTypes && eventTypes.length > 3 && (
            <NativeSelect
              label="Длительность"
              value={durationFilter}
              onChange={(event) => setDurationFilter(event.currentTarget.value as DurationFilter)}
              data={[
                { value: 'all', label: 'Любая' },
                { value: 'up-to-30', label: 'До 30 минут' },
                { value: '31-to-60', label: '31–60 минут' },
                { value: 'over-60', label: 'Больше 60 минут' },
              ]}
              w={220}
            />
          )}
        </Group>

        {error && (
          <Alert color="red" title="Не получилось загрузить встречи" mb="xl">
            <Text mb="sm">{error}</Text>
            <Button variant="light" color="red" onClick={() => load()}>
              Попробовать снова
            </Button>
          </Alert>
        )}

        {!error && eventTypes === null && (
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} height={260} radius="lg" />
            ))}
          </SimpleGrid>
        )}

        {eventTypes?.length === 0 && (
          <Card withBorder radius="lg" p="xl" className="empty-card">
            <Title order={3}>Типов встреч пока нет</Title>
            <Text c="dimmed" mt="xs">
              Владелец календаря еще не добавил доступные форматы.
            </Text>
          </Card>
        )}

        {eventTypes && eventTypes.length > 0 && visibleEventTypes?.length === 0 && (
          <Card withBorder radius="lg" p="xl" className="empty-card">
            <Title order={3}>Подходящих форматов нет</Title>
            <Button variant="light" mt="md" onClick={() => setDurationFilter('all')}>
              Показать все
            </Button>
          </Card>
        )}

        {visibleEventTypes && visibleEventTypes.length > 0 && (
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            {visibleEventTypes.map((eventType) => (
              <Card key={eventType.id} withBorder radius="lg" p="xl" className="event-card">
                <Stack h="100%" gap="md">
                  <Badge variant="light" color="indigo" w="fit-content">
                    {eventType.durationMinutes} минут
                  </Badge>
                  <div>
                    <Title order={3}>{eventType.name}</Title>
                    <Text c="dimmed" mt="sm" lineClamp={4}>
                      {eventType.description || 'Описание встречи пока не добавлено.'}
                    </Text>
                  </div>
                  <Button
                    component="a"
                    href={`/event-types/${eventType.id}`}
                    mt="auto"
                    size="md"
                    radius="md"
                  >
                    Выбрать время
                  </Button>
                </Stack>
              </Card>
            ))}
          </SimpleGrid>
        )}
      </Container>
    </>
  )
}
