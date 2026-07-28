import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EventTypesPage } from './EventTypesPage'
import { listEventTypes } from '../api/client'

vi.mock('../api/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/client')>()
  return { ...original, listEventTypes: vi.fn() }
})

const mockedListEventTypes = vi.mocked(listEventTypes)

function renderPage() {
  return render(
    <MantineProvider>
      <EventTypesPage />
    </MantineProvider>,
  )
}

describe('EventTypesPage', () => {
  beforeEach(() => mockedListEventTypes.mockReset())

  it('sorts five formats and filters them by duration', async () => {
    mockedListEventTypes.mockResolvedValue([
      { id: 'project-review', name: 'Разбор проекта', description: 'Большая встреча', durationMinutes: 90 },
      { id: 'consultation', name: 'Консультация', description: 'Подробный разбор', durationMinutes: 60 },
      { id: 'intro-call', name: 'Знакомство', description: 'Короткая встреча', durationMinutes: 30 },
      { id: 'resume-review', name: 'Разбор резюме', description: 'Рекомендации', durationMinutes: 45 },
      { id: 'quick-question', name: 'Быстрый вопрос', description: 'Один вопрос', durationMinutes: 15 },
    ])
    const user = userEvent.setup()

    renderPage()

    expect(await screen.findByText('Быстрый вопрос')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Выбрать время' })).toHaveLength(5)
    expect(screen.getAllByRole('link', { name: 'Выбрать время' })[0]).toHaveAttribute('href', '/event-types/quick-question')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Длительность' }), 'up-to-30')

    expect(screen.getAllByRole('link', { name: 'Выбрать время' })).toHaveLength(2)
    expect(screen.getByText('Быстрый вопрос')).toBeInTheDocument()
    expect(screen.getByText('Знакомство')).toBeInTheDocument()
    expect(screen.queryByText('Консультация')).not.toBeInTheDocument()
  })

  it('renders the empty state', async () => {
    mockedListEventTypes.mockResolvedValue([])
    renderPage()
    expect(await screen.findByText('Типов встреч пока нет')).toBeInTheDocument()
  })
})
