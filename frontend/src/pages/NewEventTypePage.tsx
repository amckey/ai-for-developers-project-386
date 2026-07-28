import { useState } from 'react'
import {
  Alert,
  Anchor,
  Button,
  Container,
  NumberInput,
  Paper,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import {
  ApiError,
  createEventType,
  type CreateEventTypeRequest,
  type EventType,
} from '../api/client'

export function NewEventTypePage() {
  const [created, setCreated] = useState<EventType | null>(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const form = useForm<CreateEventTypeRequest>({
    initialValues: {
      id: '',
      name: '',
      description: '',
      durationMinutes: 30,
    },
    validate: {
      id: (value) => (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? null : 'Используйте строчные латинские буквы, цифры и дефисы'),
      name: (value) => {
        if (!value.trim()) return 'Введите название'
        return value.length <= 120 ? null : 'Не больше 120 символов'
      },
      description: (value) => (value.length <= 2000 ? null : 'Не больше 2000 символов'),
      durationMinutes: (value) => (value >= 1 && value <= 480 ? null : 'От 1 до 480 минут'),
    },
  })

  const submit = form.onSubmit(async (values) => {
    setSubmitting(true)
    setError('')
    setCreated(null)
    try {
      const result = await createEventType({
        ...values,
        id: values.id.trim(),
        name: values.name.trim(),
        description: values.description.trim(),
      })
      setCreated(result)
      form.reset()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) {
        setError('Этот идентификатор уже занят. Выберите другой.')
        form.setFieldError('id', 'Идентификатор должен быть уникальным')
      } else {
        setError(reason instanceof ApiError ? reason.message : 'Не удалось создать тип встречи')
      }
    } finally {
      setSubmitting(false)
    }
  })

  return (
    <Container size="sm" py={48}>
      <Anchor href="/admin/bookings" c="dimmed">← Предстоящие встречи</Anchor>
      <Text tt="uppercase" fw={700} size="sm" c="violet.7" mt="xl">Настройки календаря</Text>
      <Title order={1} mt={4}>Новый тип встречи</Title>
      <Text c="dimmed" size="lg" mt="sm" mb="xl">
        Опишите формат и длительность. После создания он появится в публичном каталоге.
      </Text>

      <Alert color="yellow" variant="light" mb="xl" title="Учебная версия">
        Административные страницы доступны без авторизации согласно границам первой версии.
      </Alert>

      {created && (
        <Alert color="teal" title="Тип встречи создан" mb="xl">
          «{created.name}» готов к публикации. Prism возвращает пример, но не сохраняет его между запросами.
        </Alert>
      )}
      {error && <Alert color="red" title="Не удалось создать тип" mb="xl">{error}</Alert>}

      <Paper withBorder radius="xl" p={{ base: 'lg', sm: 36 }}>
        <form onSubmit={submit}>
          <Stack gap="lg">
            <TextInput
              label="Идентификатор"
              description="Будет частью адреса встречи, например intro-call"
              placeholder="intro-call"
              required
              {...form.getInputProps('id')}
            />
            <TextInput
              label="Название"
              placeholder="Знакомство"
              required
              {...form.getInputProps('name')}
            />
            <Textarea
              label="Описание"
              placeholder="Расскажите гостю, что вы обсудите"
              minRows={4}
              {...form.getInputProps('description')}
            />
            <NumberInput
              label="Длительность, минут"
              min={1}
              max={480}
              required
              {...form.getInputProps('durationMinutes')}
            />
            <Button type="submit" size="lg" loading={submitting}>Создать тип встречи</Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  )
}
