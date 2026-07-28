import { expect, test } from '@playwright/test'

test('global navigation connects guest and owner pages', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Cal Clone — главная' })).toBeVisible()
  await expect(page.getByText('Cal Clone', { exact: true })).toHaveCount(2)

  await page.getByRole('link', { name: 'Владелец' }).click()
  await expect(page).toHaveURL(/\/admin\/bookings$/)
  await expect(page.getByRole('heading', { name: 'Предстоящие встречи' })).toBeVisible()

  await page.getByRole('link', { name: 'Создать тип встречи' }).click()
  await expect(page.getByRole('heading', { name: 'Новый тип встречи' })).toBeVisible()
  await page.getByRole('link', { name: '← Предстоящие встречи' }).click()
  await expect(page).toHaveURL(/\/admin\/bookings$/)

  await page.getByRole('link', { name: 'Записаться' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Что обсудим?' })).toBeVisible()
})

test('owner bookings shows empty state and recovers from a network error', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/v1/admin/bookings', (route) =>
    route.fulfill({ json: [] }),
  )
  await page.goto('/admin/bookings')
  await expect(page.getByRole('heading', { name: 'Встреч пока нет' })).toBeVisible()

  await page.unrouteAll({ behavior: 'wait' })
  let requestCount = 0
  await page.route((url) => url.pathname === '/api/v1/admin/bookings', async (route) => {
    requestCount += 1
    if (requestCount === 1) {
      await route.abort('failed')
      return
    }
    await route.continue()
  })
  await page.reload()
  await expect(page.getByText('Не получилось загрузить встречи')).toBeVisible()
  await page.getByRole('button', { name: 'Попробовать снова' }).click()
  await expect(page.getByText('Не получилось загрузить встречи')).toHaveCount(0)
  expect(requestCount).toBe(2)
})

test('unknown routes lead back to the catalog', async ({ page }) => {
  await page.goto('/unknown-page')
  await expect(page.getByText('404', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible()
  await page.getByRole('link', { name: 'На главную' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Что обсудим?' })).toBeVisible()
})