import { Button, Container, Stack, Text, Title } from '@mantine/core'

export function NotFoundPage() {
  return (
    <Container size="sm" py={100}>
      <Stack align="center" ta="center">
        <Text className="not-found-code">404</Text>
        <Title order={1}>Страница не найдена</Title>
        <Text c="dimmed" size="lg">Проверьте адрес или вернитесь к доступным типам встреч.</Text>
        <Button component="a" href="/" mt="md">На главную</Button>
      </Stack>
    </Container>
  )
}
