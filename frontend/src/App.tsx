import { AppShell, Button, Container, Group, Text } from '@mantine/core'
import { BookingPage } from './pages/BookingPage'
import { EventTypesPage } from './pages/EventTypesPage'
import { NewEventTypePage } from './pages/NewEventTypePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OwnerBookingsPage } from './pages/OwnerBookingsPage'

function App() {
  const path = window.location.pathname
  const eventTypeMatch = path.match(/^\/event-types\/([^/]+)$/)
  const isAdmin = path.startsWith('/admin')
  const page = path === '/'
    ? <EventTypesPage />
    : eventTypeMatch
      ? <BookingPage eventTypeId={decodeURIComponent(eventTypeMatch[1])} />
      : path === '/admin/bookings'
        ? <OwnerBookingsPage />
        : path === '/admin/event-types/new'
          ? <NewEventTypePage />
          : <NotFoundPage />

  return (
    <AppShell header={{ height: 72 }} footer={{ height: 72 }}>
      <AppShell.Header className="app-header">
        <Container size="lg" h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <a href="/" className="brand" aria-label="Cal Clone — главная">
              <span className="brand-mark" aria-hidden="true">C</span>
              <span>Cal Clone</span>
            </a>
            <Group gap="xs" wrap="nowrap">
              <Button component="a" href="/" variant={!isAdmin ? 'light' : 'subtle'} color="violet">
                Записаться
              </Button>
              <Button
                component="a"
                href="/admin/bookings"
                variant={isAdmin ? 'light' : 'subtle'}
                color="gray"
              >
                Владелец
              </Button>
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        {page}
      </AppShell.Main>

      <AppShell.Footer className="app-footer">
        <Container size="lg" h="100%">
          <Group h="100%">
            <Text size="sm" c="dimmed">Cal Clone</Text>
          </Group>
        </Container>
      </AppShell.Footer>
    </AppShell>
  )
}

export default App
