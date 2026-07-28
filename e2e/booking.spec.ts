import { expect, test, type Page } from '@playwright/test'

interface Slot {
  startsAt: string
  endsAt: string
}

interface Availability {
  timeZone: string
  slots: Slot[]
}

function formatTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

async function openFirstSlot(page: Page, eventTypeId = 'intro-call') {
  const availabilityResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === `/api/v1/event-types/${eventTypeId}/slots`,
  )
  await page.goto(`/event-types/${eventTypeId}`)
  const availability = await (await availabilityResponse).json() as Availability
  const slot = availability.slots[0]
  const timeLabel = formatTime(slot.startsAt, availability.timeZone)
  await page.getByRole('region', { name: 'Выбор времени' })
    .getByRole('button', { name: timeLabel, exact: true })
    .click()
  return { availability, slot, timeLabel }
}

async function createBooking(page: Page, eventTypeId: string, slot: Slot, guestName: string) {
  return page.request.post('/api/v1/bookings', {
    data: {
      eventTypeId,
      startsAt: slot.startsAt,
      guestName,
      guestEmail: `${guestName.toLowerCase().replaceAll(' ', '-')}@example.com`,
    },
  })
}

test('guest books a meeting that appears for the owner', async ({ page }) => {
  const guestName = 'Playwright Guest'
  const guestEmail = 'playwright@example.com'

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Знакомство' })).toBeVisible()
  await page.locator('a[href="/event-types/intro-call"]').click()
  await expect(page).toHaveURL(/\/event-types\/intro-call$/)

  const timePicker = page.getByRole('region', { name: 'Выбор времени' })
  await timePicker.getByRole('button').first().click()
  await page.getByRole('textbox', { name: 'Имя' }).fill('   ')
  await page.getByRole('textbox', { name: 'Email' }).fill('invalid@email')
  await page.getByRole('button', { name: /^Подтвердить/ }).click()
  await expect(page.getByText('Введите имя')).toBeVisible()
  await expect(page.getByText('Введите корректный email')).toBeVisible()

  await page.getByRole('textbox', { name: 'Имя' }).fill(guestName)
  await page.getByRole('textbox', { name: 'Email' }).fill(guestEmail)

  const bookingResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/bookings') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: /^Подтвердить/ }).click()
  expect((await bookingResponse).status()).toBe(201)

  await expect(page.getByText('Запись подтверждена')).toBeVisible()
  await expect(page.getByRole('heading', { name: `До встречи, ${guestName}!` })).toBeVisible()
  await expect(page.getByText(guestEmail, { exact: false })).toBeVisible()

  await page.getByRole('link', { name: 'Владелец' }).click()
  await expect(page).toHaveURL(/\/admin\/bookings$/)
  await expect(page.getByRole('heading', { name: 'Предстоящие встречи' })).toBeVisible()
  await expect(page.getByText(guestName)).toBeVisible()
  await expect(page.getByRole('link', { name: guestEmail })).toHaveAttribute('href', `mailto:${guestEmail}`)
  await expect(page.getByText(/Время показано в часовом поясе браузера:/)).toBeVisible()
})

test('owner bookings are sorted chronologically', async ({ page }) => {
  const availabilityResponse = await page.request.get('/api/v1/event-types/quick-question/slots')
  expect(availabilityResponse.status()).toBe(200)
  const availability = await availabilityResponse.json() as Availability
  const earlierSlot = availability.slots[0]
  const laterSlot = availability.slots[1]
  const suffix = Date.now()
  const earlierGuest = `Earlier Guest ${suffix}`
  const laterGuest = `Later Guest ${suffix}`

  expect((await createBooking(page, 'quick-question', laterSlot, laterGuest)).status()).toBe(201)
  expect((await createBooking(page, 'quick-question', earlierSlot, earlierGuest)).status()).toBe(201)

  await page.goto('/admin/bookings')
  const bookingTexts = await page.locator('.booking-card').allTextContents()
  expect(bookingTexts.findIndex((text) => text.includes(earlierGuest)))
    .toBeLessThan(bookingTexts.findIndex((text) => text.includes(laterGuest)))
})

test('booking refreshes an occupied slot and preserves guest details', async ({ page }) => {
  const guestName = 'Stale Slot Guest'
  const guestEmail = 'stale-slot@example.com'
  const { slot, timeLabel } = await openFirstSlot(page)
  await page.getByRole('textbox', { name: 'Имя' }).fill(guestName)
  await page.getByRole('textbox', { name: 'Email' }).fill(guestEmail)

  expect((await createBooking(page, 'intro-call', slot, 'Competing Guest')).status()).toBe(201)
  const staleResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/bookings') && response.request().method() === 'POST',
  )
  const refreshedAvailability = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/event-types/intro-call/slots') && response.request().method() === 'GET',
  )
  await page.getByRole('button', { name: /^Подтвердить/ }).click()

  expect((await staleResponse).status()).toBe(422)
  expect((await refreshedAvailability).status()).toBe(200)
  await expect(page.getByText('Выбранное время больше недоступно. Список свободных слотов обновлен.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Выбор времени' })
    .getByRole('button', { name: timeLabel, exact: true })).toHaveCount(0)
  await page.getByRole('region', { name: 'Выбор времени' }).getByRole('button').first().click()
  await expect(page.getByRole('textbox', { name: 'Имя' })).toHaveValue(guestName)
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue(guestEmail)
})

test('booking page handles a missing event type and no available slots', async ({ page }) => {
  await page.goto('/event-types/missing')
  await expect(page.getByText('Встреча недоступна')).toBeVisible()
  await expect(page.getByText('Такого типа встречи больше нет.')).toBeVisible()
  await page.getByRole('link', { name: 'Вернуться к списку встреч' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.route((url) => url.pathname === '/api/v1/event-types/intro-call/slots', (route) =>
    route.fulfill({
      json: {
        generatedAt: new Date().toISOString(),
        timeZone: 'Europe/Riga',
        windowStartsAt: new Date().toISOString(),
        windowEndsAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
        slotIntervalMinutes: 30,
        slots: [],
      },
    }),
  )
  await page.goto('/event-types/intro-call')
  await expect(page.getByText('Свободных слотов пока нет')).toBeVisible()
})

test('booking page reports initial and submit network errors', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/v1/event-types/intro-call/slots', (route) =>
    route.abort('failed'),
  )
  await page.goto('/event-types/intro-call')
  await expect(page.getByText('Встреча недоступна')).toBeVisible()
  await expect(page.getByText('Не удалось загрузить свободное время')).toBeVisible()

  await page.unrouteAll({ behavior: 'wait' })
  await openFirstSlot(page)
  await page.getByRole('textbox', { name: 'Имя' }).fill('Server Error Guest')
  await page.getByRole('textbox', { name: 'Email' }).fill('server-error@example.com')
  await page.route((url) => url.pathname === '/api/v1/bookings', (route) =>
    route.fulfill({ status: 500, json: { code: 'invalid_input', message: 'Бронирование временно недоступно' } }),
  )
  await page.getByRole('button', { name: /^Подтвердить/ }).click()
  await expect(page.getByText('Бронирование временно недоступно')).toBeVisible()
})

test('booking distinguishes a concurrent conflict', async ({ page }) => {
  await openFirstSlot(page)
  await page.getByRole('textbox', { name: 'Имя' }).fill('Conflict Guest')
  await page.getByRole('textbox', { name: 'Email' }).fill('conflict@example.com')
  await page.route((url) => url.pathname === '/api/v1/bookings', (route) =>
    route.fulfill({ status: 409, json: { code: 'booking_conflict', message: 'Slot taken' } }),
  )
  await page.getByRole('button', { name: /^Подтвердить/ }).click()
  await expect(page.getByText('Это время только что заняли. Выберите другой слот.')).toBeVisible()
  await page.getByRole('region', { name: 'Выбор времени' }).getByRole('button').first().click()
  await expect(page.getByRole('textbox', { name: 'Имя' })).toHaveValue('Conflict Guest')
})

test('booking reports when availability refresh fails after a stale slot', async ({ page }) => {
  let availabilityRequests = 0
  let failRefresh = false
  await page.route((url) => url.pathname === '/api/v1/event-types/intro-call/slots', async (route) => {
    availabilityRequests += 1
    if (failRefresh) {
      await route.abort('failed')
      return
    }
    await route.continue()
  })
  const { slot } = await openFirstSlot(page)
  await page.getByRole('textbox', { name: 'Имя' }).fill('Refresh Error Guest')
  await page.getByRole('textbox', { name: 'Email' }).fill('refresh-error@example.com')
  expect((await createBooking(page, 'intro-call', slot, 'Refresh Competitor')).status()).toBe(201)

  failRefresh = true
  await page.getByRole('button', { name: /^Подтвердить/ }).click()
  await expect(page.getByText('Время недоступно, а обновить список слотов не удалось. Попробуйте еще раз.')).toBeVisible()
  expect(availabilityRequests).toBeGreaterThanOrEqual(2)
})