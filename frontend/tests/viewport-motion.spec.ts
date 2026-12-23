import { test, expect } from '@playwright/test'

for (const width of [390, 1440]) test(`charts wait for visibility and reserve counter width at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 600 })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Explore Preview', exact: true }).click()
  const chart = page.locator('[data-motion-chart="vertical"]')
  const bar = chart.locator('.chart-bar').first()
  const number = bar.locator('.animated-number > span')
  await expect(chart).toHaveAttribute('data-motion', 'waiting')
  await page.waitForTimeout(1500)
  await expect(bar).toHaveCSS('animation-name', 'none')
  await expect(number).toHaveText('0%')
  await page.evaluate(() => document.fonts.ready)
  const before = await number.locator('..').evaluate(e => e.getBoundingClientRect().width)
  await chart.scrollIntoViewIfNeeded()
  await expect(chart).toHaveAttribute('data-motion', 'visible')
  await expect(bar).toHaveCSS('animation-name', 'campus-fill-vertical')
  await expect(number).toHaveText('83%')
  expect(await number.locator('..').evaluate(e => e.getBoundingClientRect().width)).toBeCloseTo(before, 0)
  await page.screenshot({ path: `test-results/viewport-chart-${width}.png` })
  await page.goto('/attendance')
  const scope = page.locator('[data-motion-chart="horizontal"]').last()
  await expect(scope).toHaveAttribute('data-motion', 'waiting')
  await expect(scope.locator('.animated-number > span')).toHaveText('0%')
  const marker = scope.locator('.attendance-target')
  await scope.scrollIntoViewIfNeeded()
  const initial = await marker.boundingBox()
  await expect(scope).toHaveAttribute('data-motion', 'visible')
  await expect(scope.locator('.animated-number > span')).toHaveText('83%')
  expect((await marker.boundingBox())!.x).toBeCloseTo(initial!.x, 0)
})

test('reduced motion exposes final data even before scrolling and when preference changes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Explore Preview', exact: true }).click()
  const chart = page.locator('[data-motion-chart="vertical"]')
  await expect(chart).toHaveAttribute('data-motion', 'waiting')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(chart.locator('.animated-number > span').first()).toHaveText('83%')
  await expect(chart.locator('.chart-bar').first()).toHaveCSS('animation-name', 'none')
  await page.goto('/attendance')
  await expect(page.locator('.ring-value')).toHaveCSS('animation-name', 'none')
  const offset = await page.locator('.ring-value').evaluate(e => parseFloat(getComputedStyle(e).strokeDashoffset))
  expect(offset).toBeCloseTo(326.726 * .13, 1)
})

test('sign-in shows loading feedback and blocks repeated submissions', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  let submitted!: () => void
  const requested = new Promise<void>(resolve => { submitted = resolve })
  let requests = 0
  await page.route('**/api/auth/login', async route => {
    requests++
    submitted()
    await gate
    await route.fulfill({ status: 401, json: { message: 'Please check your email and password.' } })
  })
  await page.goto('/login')
  await page.getByRole('textbox', { name: 'Email address', exact: true }).fill('visual-review@example.com')
  await page.locator('input[type="password"]').fill('CampusPreview123!')
  await page.getByRole('button', { name: 'Sign in to workspace', exact: true }).click()
  await requested
  await expect(page.getByRole('button', { name: /Please wait/ })).toBeDisabled()
  await expect(page.getByRole('progressbar')).toBeVisible()
  release()
  await expect(page.getByRole('button', { name: 'Sign in to workspace', exact: true })).toBeEnabled()
  expect(requests).toBe(1)
})

test('filled action buttons keep a visible keyboard focus ring in both themes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Explore Preview', exact: true }).click()
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => localStorage.setItem('campusconnect_theme', JSON.stringify(theme)), theme)
    await page.goto('/profile')
    await page.getByRole('button', { name: 'Edit profile', exact: true }).click()
    await page.getByRole('button', { name: 'Cancel', exact: true }).focus()
    await page.keyboard.press('Tab')
    const save = page.getByRole('button', { name: 'Save profile', exact: true })
    await expect(save).toBeFocused()
    await expect(save).toHaveCSS('outline-color', theme === 'light' ? 'rgb(81, 69, 205)' : 'rgb(184, 172, 255)')
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  }
})
