import { expect, test } from '@playwright/test'

test.describe('CreativeFlow Auth & Theme E2E', () => {
  test('login page renders brand, form, and dark/light toggle', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Masuk ke Workspace' })).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()

    // Toggle dark mode
    const toggleBtn = page.getByRole('button', { name: /Gelap|Terang/ })
    await toggleBtn.click()
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('can navigate from login to register page', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: 'Daftar gratis' }).click()
    await expect(page).toHaveURL(/\/register/)
    await expect(page.getByRole('heading', { name: 'Buat Akun CreativeFlow' })).toBeVisible()
  })
})
