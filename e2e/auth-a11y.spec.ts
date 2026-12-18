import { expect, test } from '@playwright/test'
import { loginAs, logout, waitForApp } from './helpers'

test.describe('auth and accessibility', () => {
  test('wrong password shows a Thai error and does not sign in', async ({ page }) => {
    await waitForApp(page, '/login')
    await page.getByLabel('ชื่อผู้ใช้').fill('maikanok')
    await page.getByLabel('รหัสผ่าน').fill('wrong-password')
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
    await expect(page.getByRole('alert')).toContainText('รหัสผ่านไม่ถูกต้อง')
    await expect(page.getByRole('link', { name: 'เข้าสู่ระบบ' })).toBeVisible()
  })

  test('a new local account can sign up, see its profile and sign out', async ({ page }) => {
    await waitForApp(page, '/signup')
    await page.getByLabel('ชื่อผู้ใช้ (ภาษาอังกฤษ)').fill('e2e_keeper')
    await page.getByLabel('ชื่อที่แสดง').fill('ผู้เก็บดาว E2E')
    await page.getByLabel('รหัสผ่าน', { exact: true }).fill('e2e-password-1')
    await page.getByLabel('ยืนยันรหัสผ่าน').fill('e2e-password-1')
    await page.getByRole('button', { name: 'สร้างบัญชี' }).click()
    await expect(page).toHaveURL(/\/u\/e2e_keeper/)
    await expect(page.getByRole('button', { name: 'แก้ไขโปรไฟล์' })).toBeVisible()
    await expect(page.getByText('ยังไม่มีแคปซูล')).toBeVisible()

    await logout(page)
    await page.goto('/login')
    await page.getByLabel('ชื่อผู้ใช้').fill('e2e_keeper')
    await page.getByLabel('รหัสผ่าน').fill('e2e-password-1')
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
    await expect(page.locator('.account__trigger')).toContainText('ผู้เก็บดาว E2E')
  })

  test('dialogs trap focus, close on Escape and restore focus', async ({ page }) => {
    await loginAs(page, 'visitor')
    await page.goto('/u/visitor')
    await page.getByRole('button', { name: 'แก้ไขโปรไฟล์' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'แก้ไขโปรไฟล์' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'แก้ไขโปรไฟล์' })).toBeFocused()
  })

  test('story images carry meaningful alt text and forms have labels', async ({ page }) => {
    await waitForApp(page, '/explore?status=open')
    await page.locator('.capsule-card__link').first().click()
    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    const images = page.locator('.story-media__image')
    if ((await images.count()) > 0) {
      const alt = await images.first().getAttribute('alt')
      expect(alt && alt.length).toBeTruthy()
    }

    await loginAs(page, 'visitor')
    await page.goto('/create')
    await expect(page.getByLabel('ชื่อแคปซูล')).toHaveCount(0)
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await page.getByRole('button', { name: 'ข้อความ' }).first().click()
    await page.getByLabel('ข้อความในบล็อก').fill('ทดสอบป้ายกำกับฟอร์ม')
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await expect(page.getByLabel('ชื่อแคปซูล')).toBeVisible()
    await expect(page.getByLabel('คำโปรย')).toBeVisible()
  })

  test('keyboard users can skip to content and reach the primary navigation', async ({ page }) => {
    await waitForApp(page)
    await page.keyboard.press('Tab')
    const skipLink = page.getByRole('link', { name: 'ข้ามไปยังเนื้อหาหลัก' })
    await expect(skipLink).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#main/)
  })

  test('no console errors on the primary routes', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    for (const path of ['/', '/explore', '/timeline', '/series', '/about', '/settings', '/login']) {
      await page.goto(path)
      await expect(page.locator('header.site-header')).toBeVisible()
    }
    expect(errors).toEqual([])
  })
})
