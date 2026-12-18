import { expect, type Page } from '@playwright/test'

export const DEMO_PASSWORD = 'dream136'

/** Seeds/DB bootstrap can take a moment on first paint. */
export async function waitForApp(page: Page, path = '/') {
  await page.goto(path)
  await expect(page.locator('header.site-header')).toBeVisible()
  await expect(page.locator('.page-loader')).toHaveCount(0, { timeout: 20_000 })
}

export async function loginAs(page: Page, handle: string) {
  await page.goto('/login')
  const row = page.locator('.demo-account', { hasText: `@${handle}` })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: 'เข้าใช้' }).click()
  await expect(page.locator('.account__trigger')).toBeVisible({ timeout: 15_000 })
}

export async function logout(page: Page) {
  await page.goto('/')
  await page.locator('.account__trigger').click()
  await page.getByRole('menuitem', { name: /ออกจากระบบ/ }).click()
  await expect(page.getByRole('link', { name: 'เข้าสู่ระบบ' })).toBeVisible()
}

export async function setTimeOffset(page: Page, label: string) {
  await page.goto('/settings')
  await page.getByRole('button', { name: label, exact: true }).click()
  await expect(page.locator('.time-banner--simulated')).toBeVisible()
}

export async function resetTime(page: Page) {
  await page.goto('/settings')
  await page.locator('#main').getByRole('button', { name: 'กลับเวลาจริง' }).click()
}

export async function findCapsuleHref(
  page: Page,
  options: { status?: 'locked' | 'open' | 'expired' },
): Promise<string> {
  await waitForApp(page, `/explore${options.status ? `?status=${options.status}` : ''}`)
  const first = page.locator('.capsule-card__link').first()
  await expect(first).toBeVisible()
  const href = await first.getAttribute('href')
  if (!href) throw new Error('no capsule found')
  return href
}

/** Creates, seals and returns the new capsule URL (must be logged in). */
export async function createCapsule(
  page: Page,
  options: {
    title: string
    teaser?: string
    text?: string
    unlockLabel?: string
    vesselName?: string
    withImage?: boolean
    seriesId?: string
  },
): Promise<string> {
  await page.goto(options.seriesId ? `/create?series=${options.seriesId}` : '/create')
  await expect(page.getByRole('heading', { name: 'ผนึกแคปซูลใหม่' })).toBeVisible()
  if (options.vesselName) {
    await page.getByRole('button', { name: new RegExp(options.vesselName) }).click()
  }
  await page.getByRole('button', { name: 'ถัดไป' }).click()

  await page.getByRole('button', { name: 'ข้อความ' }).first().click()
  await page
    .getByLabel('ข้อความในบล็อก')
    .fill(options.text ?? 'ข้อความทดสอบอัตโนมัติที่ใช้ตรวจสอบการผนึกแคปซูล')
  if (options.withImage) {
    await page.locator('input[type=file]').setInputFiles('public/demo/memory-bloom-02.jpg')
    await expect(page.locator('.block-card__preview img')).toBeVisible()
  }
  await page.getByRole('button', { name: 'ถัดไป' }).click()

  await page.getByLabel('ชื่อแคปซูล').fill(options.title)
  await page
    .getByLabel('คำโปรย')
    .fill(options.teaser ?? 'คำโปรยอัตโนมัติที่ยาวพอสำหรับการตรวจสอบแบบฟอร์ม')
  await page.getByRole('button', { name: 'ถัดไป' }).click()
  await page.getByRole('button', { name: options.unlockLabel ?? 'อีก 1 สัปดาห์' }).click()
  await page.getByRole('button', { name: 'ถัดไป' }).click()

  await expect(page.getByRole('heading', { name: 'ตรวจทานก่อนผนึก' })).toBeVisible()
  await page.getByRole('button', { name: 'ผนึกแคปซูล' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'ผนึกเลย' }).click()
  await page.waitForURL('**/capsule/**', { timeout: 20_000 })
  await expect(page.locator('.page-loader')).toHaveCount(0)
  return page.url()
}
