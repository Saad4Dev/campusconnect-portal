import { test, expect } from '@playwright/test'
const healthy = () => ({ status: 'ok', checks: { database: { status: 'ok' }, authentication: { status: 'ok' } } })
test('outage is explained, guest preview and persistence work while every live API is down', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  let requests = 0
  await page.route('**/api/**', route => { requests++; return route.fulfill({ status: 503, json: { status: 'degraded', message: 'Live campus services are temporarily unavailable. Guest preview is still available.' } }) })
  await page.goto('/login')
  await expect(page.locator('.backend-status')).toContainText('temporarily unavailable')
  await page.getByRole('textbox', { name: 'Email address', exact: true }).fill('outage@example.com')
  await page.locator('input[type=password]').fill('OutageTest!12345')
  await page.getByRole('button', { name: 'Sign in to workspace', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Guest preview is still available.' }).last()).toBeVisible()
  for (const role of ['Student', 'Faculty', 'Administrator', 'Department lead']) {
    if (!page.url().endsWith('/login')) { await page.evaluate(() => { localStorage.removeItem('campusconnect_token'); localStorage.removeItem('campusconnect_user') }); await page.goto('/login') }
    await page.getByRole('button', { name: role, exact: true }).click()
    await page.getByRole('button', { name: 'Explore Preview', exact: true }).click()
    await expect(page.locator('h1')).toBeVisible()
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.locator('.backend-status')).toContainText('guest preview remains fully available')
    expect(await page.evaluate(() => localStorage.getItem('campusconnect_token'))).toMatch(/^demo:/)
    const user = await page.evaluate(() => localStorage.getItem('campusconnect_user'))
    await page.reload()
    await expect(page.locator('h1')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('campusconnect_user'))).toBe(user)
  }
  await page.goto('/attendance')
  await expect(page.locator('h1')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
  await page.screenshot({ path: 'test-results/outage-preview-mobile.png', fullPage: true })
  expect(requests).toBeGreaterThan(1)
})
test('rechecking clears outage notice after live services recover', async ({ page }) => {
  let available = false
  await page.route('**/api/health', route => route.fulfill({ status: available ? 200 : 503, json: available ? healthy() : { status: 'degraded' } }))
  await page.goto('/login')
  await expect(page.locator('.backend-status')).toBeVisible()
  available = true
  await page.locator('.backend-status').getByRole('button', { name: 'Retry' }).click()
  await expect(page.locator('.backend-status')).toHaveCount(0)
})
test('database unavailable does not erase a signed-in account or saved session', async ({ page }) => {
  await page.goto('/login')
  await page.evaluate(() => {
    localStorage.setItem('campusconnect_token', 'outage-saved-session')
    localStorage.setItem('campusconnect_refresh', 'outage-saved-refresh')
    localStorage.setItem('campusconnect_user', JSON.stringify({ id: 123, role: 'STUDENT', fullName: 'Outage Review', email: 'outage@example.com', department: 'Not assigned' }))
  })
  await page.route('**/api/**', route => route.fulfill({ status: 503, json: { message: 'Campus data is temporarily unavailable.', status: 'degraded' } }))
  await page.goto('/dashboard')
  await expect(page.locator('.backend-status')).toBeVisible()
  await expect(page.getByText(/Your saved session is still on this device/)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('campusconnect_token'))).toBe('outage-saved-session')
  expect(await page.evaluate(() => localStorage.getItem('campusconnect_refresh'))).toBe('outage-saved-refresh')
})


test('an unavailable account without a cached profile can still reach preview', async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ status: 503, json: { status: 'degraded', message: 'Campus services are temporarily unavailable.' } }))
  await page.goto('/login')
  await page.evaluate(() => localStorage.setItem('campusconnect_token', 'outage-no-cached-profile'))
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Reconnect to your account' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out and explore preview' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('button', { name: 'Explore Preview', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.locator('h1')).toBeVisible()
})
