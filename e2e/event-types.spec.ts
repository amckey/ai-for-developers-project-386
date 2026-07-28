import { expect, test } from '@playwright/test'

test('owner form validates every field and reports a duplicate id', async ({ page }) => {
  await page.goto('/admin/event-types/new')
  const id = page.getByRole('textbox', { name: /Идентификатор/ })
  const name = page.getByRole('textbox', { name: /Название/ })
  const description = page.getByRole('textbox', { name: /Описание/ })
  const duration = page.getByRole('textbox', { name: /Длительность/ })
  const submit = page.getByRole('button', { name: 'Создать тип встречи' })

  await id.fill('Invalid ID')
  await name.fill('Проверка')
  await submit.click()
  await expect(page.getByText('Используйте строчные латинские буквы, цифры и дефисы')).toBeVisible()

  await id.fill('validation-check')
  await name.fill('   ')
  await submit.click()
  await expect(page.getByText('Введите название')).toBeVisible()

  await name.fill('Проверка')
  await description.fill('x'.repeat(2001))
  await submit.click()
  await expect(page.getByText('Не больше 2000 символов')).toBeVisible()

  await description.fill('Валидное описание')
  await duration.fill('0')
  await duration.blur()
  await expect(duration).toHaveValue('1')
  await duration.fill('481')
  await duration.blur()
  await expect(duration).toHaveValue('480')

  await id.fill('quick-question')
  await duration.fill('30')
  const duplicateResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/admin/event-types') && response.request().method() === 'POST',
  )
  await submit.click()
  expect((await duplicateResponse).status()).toBe(409)
  await expect(page.getByText('Этот идентификатор уже занят. Выберите другой.')).toBeVisible()
  await expect(page.getByText('Идентификатор должен быть уникальным')).toBeVisible()
})

test('owner creates an event type that becomes publicly bookable', async ({ page }) => {
  const eventTypeId = `playwright-${Date.now()}`
  const eventTypeName = 'Playwright консультация'

  await page.goto('/admin/bookings')
  await page.getByRole('link', { name: 'Создать тип встречи' }).click()
  await expect(page).toHaveURL(/\/admin\/event-types\/new$/)

  await page.getByRole('textbox', { name: /Идентификатор/ }).fill(eventTypeId)
  await page.getByRole('textbox', { name: /Название/ }).fill(eventTypeName)
  await page.getByRole('textbox', { name: /Описание/ }).fill('Создано сквозным тестом')
  const duration = page.getByRole('textbox', { name: /Длительность/ })
  await duration.fill('60')

  const createResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/admin/event-types') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Создать тип встречи' }).click()
  expect((await createResponse).status()).toBe(201)
  await expect(page.getByText('Тип встречи создан')).toBeVisible()
  await expect(page.getByRole('textbox', { name: /Идентификатор/ })).toHaveValue('')
  await expect(page.getByRole('textbox', { name: /Название/ })).toHaveValue('')
  await expect(duration).toHaveValue('30')

  await page.getByRole('link', { name: 'Записаться' }).click()
  await expect(page.getByRole('heading', { name: eventTypeName })).toBeVisible()
  await page.locator(`a[href="/event-types/${eventTypeId}"]`).click()
  await expect(page).toHaveURL(new RegExp(`/event-types/${eventTypeId}$`))
  await expect(page.getByRole('heading', { name: eventTypeName })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Выбор времени' }).getByRole('button').first()).toBeVisible()
})

test('owner form shows an unexpected API error', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/v1/admin/event-types', (route) =>
    route.fulfill({
      status: 500,
      json: { code: 'invalid_input', message: 'Сервис временно недоступен' },
    }),
  )
  await page.goto('/admin/event-types/new')
  await page.getByRole('textbox', { name: /Идентификатор/ }).fill('temporary-error')
  await page.getByRole('textbox', { name: /Название/ }).fill('Ошибка сервиса')
  await page.getByRole('button', { name: 'Создать тип встречи' }).click()
  await expect(page.getByText('Сервис временно недоступен')).toBeVisible()
})