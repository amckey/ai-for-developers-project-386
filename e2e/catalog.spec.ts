import { expect, test, type Page } from '@playwright/test'

interface EventType {
  id: string
  name: string
  description: string
  durationMinutes: number
}

const eventTypeLinks = (page: Page) => page.locator('a[href^="/event-types/"]')

test('catalog sorts, filters, and opens seeded event types', async ({ page }) => {
  const eventTypesResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/v1/event-types' && response.request().method() === 'GET',
  )

  await page.goto('/')
  const eventTypes = await (await eventTypesResponse).json() as EventType[]
  const sorted = [...eventTypes].sort((left, right) =>
    left.durationMinutes - right.durationMinutes || left.name.localeCompare(right.name, 'ru'),
  )

  await expect(eventTypeLinks(page)).toHaveCount(sorted.length)
  expect(await eventTypeLinks(page).evaluateAll((links) => links.map((link) => link.getAttribute('href'))))
    .toEqual(sorted.map((eventType) => `/event-types/${eventType.id}`))

  const durationFilter = page.getByRole('combobox', { name: 'Длительность' })
  for (const [value, predicate] of [
    ['up-to-30', (duration: number) => duration <= 30],
    ['31-to-60', (duration: number) => duration > 30 && duration <= 60],
    ['over-60', (duration: number) => duration > 60],
    ['all', () => true],
  ] as const) {
    await durationFilter.selectOption(value)
    await expect(eventTypeLinks(page)).toHaveCount(sorted.filter((item) => predicate(item.durationMinutes)).length)
  }

  await page.locator('a[href="/event-types/intro-call"]').click()
  await expect(page).toHaveURL(/\/event-types\/intro-call$/)
  await expect(page.getByRole('heading', { name: 'Знакомство' })).toBeVisible()
})

test('catalog shows empty and no-match states with mocked unavailable data', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/v1/event-types', (route) =>
    route.fulfill({ json: [] }),
  )
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Типов встреч пока нет' })).toBeVisible()

  await page.unrouteAll({ behavior: 'wait' })
  await page.route((url) => url.pathname === '/api/v1/event-types', (route) =>
    route.fulfill({
      json: [15, 20, 25, 30].map((durationMinutes) => ({
        id: `short-${durationMinutes}`,
        name: `Короткая встреча ${durationMinutes}`,
        description: '',
        durationMinutes,
      })),
    }),
  )
  await page.reload()
  await page.getByRole('combobox', { name: 'Длительность' }).selectOption('over-60')
  await expect(page.getByRole('heading', { name: 'Подходящих форматов нет' })).toBeVisible()
  await page.getByRole('button', { name: 'Показать все' }).click()
  await expect(eventTypeLinks(page)).toHaveCount(4)
})

test('catalog retries a failed request against Rails', async ({ page }) => {
  let requestCount = 0
  let failing = true
  await page.route((url) => url.pathname === '/api/v1/event-types', async (route) => {
    requestCount += 1
    if (failing) {
      await route.abort('failed')
      return
    }
    await route.continue()
  })

  await page.goto('/')
  await expect(page.getByText('Не удалось загрузить типы встреч')).toBeVisible()
  failing = false
  await page.getByRole('button', { name: 'Попробовать снова' }).click()
  await expect(page.getByRole('heading', { name: 'Знакомство' })).toBeVisible()
  expect(requestCount).toBeGreaterThanOrEqual(2)
})