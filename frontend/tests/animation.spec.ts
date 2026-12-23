import { test, expect } from '@playwright/test'
for (const width of [390, 1440]) test(`navigation resets scroll and attendance animation replays at ${width}`, async ({page}) => {
  await page.setViewportSize({width,height:800}); await page.goto('/login'); await page.getByRole('button',{name:'Explore Preview',exact:true}).click(); await expect(page.locator('#main-content h1')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0,document.body.scrollHeight)); await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  if(width<900) await page.getByRole('button',{name:'Open navigation'}).click()
  await page.getByRole('link',{name:'Attendance',exact:true}).click(); await expect(page).toHaveURL(/attendance/); await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  const bar=page.locator('.attendance-fill').first(); await page.locator('[data-motion-chart="horizontal"]').first().scrollIntoViewIfNeeded(); await expect(bar).toBeVisible(); await expect.poll(() => bar.evaluate(e=>getComputedStyle(e).animationName)).toContain('campus-fill-horizontal')
  await expect(page.locator('.subject-attendance-label').first()).toContainText('83%'); await page.waitForTimeout(1900)
  await page.goto('/timetable'); await page.goto('/attendance'); await page.locator('[data-motion-chart="horizontal"]').first().scrollIntoViewIfNeeded(); await expect(page.locator('.attendance-fill').first()).toBeVisible(); await expect.poll(() => page.locator('.attendance-fill').first().evaluate(e=>getComputedStyle(e).animationName)).toContain('campus-fill-horizontal')
})
test('reduced motion displays final values immediately',async({page})=>{await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/login');await page.getByRole('button',{name:'Explore Preview',exact:true}).click();await page.goto('/attendance');await expect(page.locator('.subject-attendance-label').first()).toContainText('83%');await expect(page.locator('.attendance-fill').first()).toHaveCSS('animation-name','none')})
