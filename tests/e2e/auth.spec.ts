import { expect, test } from '@playwright/test'

test.describe('CreativeFlow Auth, Theme & Guard E2E', () => {
  test('login page renders formal corporate form and dark/light toggle', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Masuk ke Workspace' })).toBeVisible()
    await expect(page.getByLabel('Email')).toHaveAttribute('placeholder', 'nama@perusahaan.co.id')
    await expect(page.getByLabel('Password')).toBeVisible()

    // Toggle dark mode
    const toggleBtn = page.getByRole('button', { name: /Gelap|Terang/ })
    await toggleBtn.click()
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('can navigate from login to register page with formal placeholders', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: 'Daftar gratis' }).click()
    await expect(page).toHaveURL(/\/register/)
    await expect(page.getByRole('heading', { name: 'Buat Akun CreativeFlow' })).toBeVisible()
    await expect(page.getByLabel('Nama Lengkap')).toHaveAttribute('placeholder', 'Nama Lengkap')
    await expect(page.getByLabel('Email')).toHaveAttribute('placeholder', 'nama@perusahaan.co.id')
  })

  test('unauthenticated user accessing workspace route is redirected to login', async ({ page }) => {
    await page.goto('/demo-agency/dashboard')
    await expect(page).toHaveURL(/\/login/)
  })
})
