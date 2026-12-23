import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
for (const theme of ['light', 'dark']) test(`aligned authentication choices and keyboard switching in ${theme}`, async ({ page }) => {
  await page.goto('/login')
  await page.evaluate(theme => localStorage.setItem('campusconnect_theme', JSON.stringify(theme)), theme)
  await page.reload()
  const group = page.locator('.auth-tabs')
  const signIn = group.getByRole('button', { name: 'Sign in', exact: true })
  const register = group.getByRole('button', { name: 'Create account', exact: true })
  for (const width of [320, 399, 768, 1440]) {
    await page.setViewportSize({ width, height: 681 })
    await page.evaluate(() => document.fonts.ready)
    for (const mode of ['register', 'login']) {
      const selected = mode === 'login' ? signIn : register
      await selected.click()
      await expect(selected).toHaveAttribute('aria-pressed', 'true')
      await expect(selected).toHaveCSS('background-color', 'rgb(81, 69, 205)')
      await expect(selected).toHaveCSS('color', 'rgb(255, 255, 255)')
      await expect(page.getByRole('textbox', { name: /Full name/ })).toHaveCount(mode === 'register' ? 1 : 0)
      const [a, b, rail] = await Promise.all([signIn.boundingBox(), register.boundingBox(), group.boundingBox()])
      expect(Math.abs(a!.width - b!.width)).toBeLessThanOrEqual(1)
      expect(a!.y).toBe(b!.y)
      expect(a!.height).toBe(b!.height)
      expect(a!.height).toBeGreaterThanOrEqual(44)
      expect(a!.x).toBeGreaterThan(rail!.x)
      expect(b!.x + b!.width).toBeLessThan(rail!.x + rail!.width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
      await group.screenshot({ path: `test-results/auth-choices-${theme}-${width}-${mode}.png` })
    }
  }
  await register.focus()
  await page.keyboard.press('Space')
  await expect(register).toHaveAttribute('aria-pressed', 'true')
  await signIn.focus()
  await page.keyboard.press('Space')
  await expect(signIn).toHaveAttribute('aria-pressed', 'true')
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(audit.violations.map(v => v.id)).toEqual([])
})
