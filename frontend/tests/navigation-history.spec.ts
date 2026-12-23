import { test, expect, type Page } from '@playwright/test'

async function enter(page: Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Explore Preview', exact: true }).click()
  await expect(page.locator('#main-content h1')).toBeVisible()
}
async function navigate(page: Page, name: string, mobile: boolean) {
  if (mobile) await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.getByRole('link', { name, exact: true }).click()
  await expect(page.locator('#main-content h1')).toBeVisible()
}
async function expectTopAfterHistory(page: Page) {
  // Native restoration runs after popstate and can overwrite a React layout reset.
  const positions = await page.evaluate(async () => {
    const values: number[] = []
    for (let i = 0; i < 10; i++) {
      await new Promise(requestAnimationFrame)
      values.push(window.scrollY)
    }
    return values
  })
  expect(positions.every(y => y === 0), JSON.stringify(positions)).toBeTruthy()
}
for (const width of [390, 1440]) test(`Back and Forward start at the top and replay attendance at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 700 })
  await enter(page)
  await navigate(page, 'Attendance', width < 900)
  const last = page.locator('[data-motion-chart="horizontal"]').last()
  await last.scrollIntoViewIfNeeded()
  await expect(last.locator('.animated-number > span')).toHaveText('83%')
  await navigate(page, 'Timetable', width < 900)
  await page.getByRole('button', { name: 'Full week', exact: true }).click()
  await expect(page.locator('.timetable-day')).toHaveCount(5)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
  await page.goBack()
  await expect(page).toHaveURL(/\/attendance$/)
  await expect(page.locator('#main-content[data-page="/attendance"] h1')).toBeVisible()
  await expectTopAfterHistory(page)
  await expect(last).toHaveAttribute('data-motion', 'waiting')
  await expect(last.locator('.animated-number > span')).toHaveText('0%')
  await last.scrollIntoViewIfNeeded()
  await expect(last).toHaveAttribute('data-motion', 'visible')
  await expect(last.locator('.animated-number > span')).toHaveText('83%')
  await page.goForward()
  await expect(page).toHaveURL(/\/timetable$/)
  await expect(page.locator('#main-content[data-page="/timetable"] h1')).toBeVisible()
  await expectTopAfterHistory(page)
  await page.screenshot({ path: `test-results/history-${width}.png`, fullPage: true })
})

test('desktop suggestions dismiss outside, on Escape and history while links remain keyboard accessible', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await enter(page)
  const input = page.getByRole('textbox', { name: 'Search campus pages', exact: true })
  const suggestions = page.getByRole('navigation', { name: 'Campus page suggestions' })
  await input.fill('attendance')
  await input.press('Tab')
  await expect(suggestions.getByRole('link', { name: 'Attendance', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(suggestions).toHaveCount(0)
  await expect(input).toBeFocused()
  await input.fill('attendance')
  await page.locator('#main-content h1').click()
  await expect(suggestions).toHaveCount(0)
  await input.fill('timetable')
  await input.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/timetable$/)
  await input.fill('attendance')
  await page.goBack()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(suggestions).toHaveCount(0)
  await input.fill('attendance')
  await suggestions.getByRole('link', { name: 'Attendance', exact: true }).click()
  await expect(page).toHaveURL(/\/attendance$/)
})

test('mobile search and navigation overlays close on browser history', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await enter(page)
  await navigate(page, 'Attendance', true)
  await page.getByRole('button', { name: 'Open campus search' }).click()
  await page.getByRole('textbox', { name: 'Search navigation', exact: true }).fill('resources')
  await page.goBack()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goForward()
  await expect(page).toHaveURL(/\/attendance$/)
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.goBack()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('button', { name: 'Open navigation', exact: true })).toHaveAttribute('aria-expanded', 'false')
})

for (const width of [390, 1440]) test(`study history scrolls internally without moving the page at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 700 })
  await enter(page)
  await page.evaluate(() => {
    const user = JSON.parse(localStorage.getItem('campusconnect_user')!)
    localStorage.setItem(`campusconnect_chat_${user.id}`, JSON.stringify(Array.from({ length: 20 }, (_, i) => ({
      id: i + 1, role: i % 2 ? 'user' : 'assistant',
      content: `Study history ${i + 1}: Review attendance, timetable and your notes before planning the next study session.`,
      timestamp: new Date().toISOString(),
    }))))
  })
  await navigate(page, 'Study companion', width < 900)
  const log = page.getByRole('log', { name: 'Conversation', exact: true })
  await expect.poll(() => log.evaluate(e => e.scrollTop + e.clientHeight >= e.scrollHeight - 2)).toBeTruthy()
  await expectTopAfterHistory(page)
  await navigate(page, 'Overview', width < 900)
  await navigate(page, 'Study companion', width < 900)
  await expect.poll(() => log.evaluate(e => e.scrollTop + e.clientHeight >= e.scrollHeight - 2)).toBeTruthy()
  await expectTopAfterHistory(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expectTopAfterHistory(page)
})
