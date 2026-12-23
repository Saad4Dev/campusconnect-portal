import { test, expect } from '@playwright/test'
test('companion gives personalised answers, deduplicates history and keeps disclosures by controls', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Explore Preview', exact: true }).click()
  await page.goto('/ai-assistant')
  await expect(page.getByRole('log')).toContainText('Hi Saad!')
  await expect(page.getByText('Preview experience · Simulated responses', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'How is my attendance this semester?', exact: true })).toHaveCount(1)
  for (let i = 0; i < 2; i++) {
    await page.getByLabel('Prompt', { exact: true }).fill('How is my attendance?')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeDisabled()
    await expect(page.getByRole('log')).toContainText('Saad, your recorded attendance is 87%.')
    await expect(page.getByLabel('Prompt', { exact: true })).toHaveValue('')
  }
  await expect(page.getByRole('button', { name: /How is my attendance\? Tap to reuse/ })).toHaveCount(1)
  await expect(page.getByRole('log')).not.toContainText('scripted response')
  await expect(page.getByRole('log')).not.toContainText('Uploaded files are not read')
  await page.reload()
  await expect(page.getByRole('log')).toContainText('Saad, your recorded attendance is 87%.')
})
