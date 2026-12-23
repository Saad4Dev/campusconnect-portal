import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
for (const theme of ['light', 'dark']) test(`authentication screens are readable and accessible in ${theme}`, async ({ page }) => {
  await page.goto('/login')
  await page.evaluate(theme => localStorage.setItem('campusconnect_theme', JSON.stringify(theme)), theme)
  await page.reload()
  for (const width of [320, 399, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 760 : 900 })
    for (const screen of ['login', 'register', 'recovery']) {
      await page.goto(screen === 'recovery' ? '/account' : '/login')
      if (screen === 'register') await page.locator('.auth-tabs').getByRole('button', { name: 'Create account' }).click()
      await page.evaluate(() => document.fonts.ready)
      await expect(page.locator('h1')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
      const field = page.getByRole('textbox', { name: 'Email address', exact: true })
      await expect(field).toBeVisible()
      if (screen === 'login' && width < 500) expect((await field.boundingBox())!.y).toBeLessThan(330)
      await page.screenshot({ path: `test-results/auth-${theme}-${width}-${screen}.png`, fullPage: true })
    }
  }
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(audit.violations.map(v => v.id)).toEqual([])
})
