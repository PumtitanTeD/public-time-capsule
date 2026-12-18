import { expect, test } from '@playwright/test'
import { findCapsuleHref, loginAs, logout, waitForApp } from './helpers'

test.describe('home and discovery', () => {
  test('home renders the cosmic hero and real seed content', async ({ page }) => {
    await waitForApp(page)
    await expect(page.getByRole('heading', { name: /ฝากความทรงจำ/ })).toBeVisible()
    await expect(page.locator('.hero__stats')).toContainText('แคปซูลสาธารณะ')
    await expect(page.getByRole('link', { name: 'สำรวจแคปซูล' }).first()).toBeVisible()
    await expect(page.locator('.capsule-card').first()).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.feature-unlock')).toBeVisible()
    await expect(page.locator('.time-banner--simulated')).toHaveCount(0)
  })

  test('explore filters and search work and never leak locked body text', async ({ page }) => {
    await waitForApp(page, '/explore')
    await expect(page.locator('.capsule-card').first()).toBeVisible()
    const allCount = await page.locator('.capsule-card').count()
    expect(allCount).toBeGreaterThan(5)

    await page.getByRole('button', { name: 'จดหมาย', exact: true }).click()
    await expect(page).toHaveURL(/category=letter/)
    const letterCount = await page.locator('.capsule-card').count()
    expect(letterCount).toBeLessThanOrEqual(allCount)

    await page.getByRole('button', { name: 'ล้างตัวกรอง' }).click()
    await page.getByLabel('ค้นหาแคปซูล').fill('zzzz-not-a-capsule')
    await expect(page.getByText('ไม่พบแคปซูลที่ตรงกับเงื่อนไข')).toBeVisible()

    // A phrase that only exists inside a sealed capsule's blocks must never match.
    await page.getByLabel('ค้นหาแคปซูล').fill('ข้อความลับเฉพาะสำหรับทดสอบ')
    await expect(page.locator('.capsule-card')).toHaveCount(0)
  })

  test('timeline groups capsules by unlock year and year chips filter', async ({ page }) => {
    await waitForApp(page, '/timeline')
    await expect(page.getByRole('heading', { name: 'ไทม์ไลน์ของความทรงจำ' })).toBeVisible()
    await expect(page.locator('.year-group').first()).toBeVisible()
    const years = page.locator('.timeline__years .year-chip')
    await expect(years.nth(1)).toBeVisible()
    await years.nth(1).click()
    await expect(page.locator('.year-group')).toHaveCount(1)
  })

  test('random page only discovers capsules a guest can see', async ({ page }) => {
    await waitForApp(page, '/random')
    const card = page.locator('.random-card')
    await expect(card).toBeVisible({ timeout: 20_000 })
    await expect(card.locator('.badge').first()).toBeVisible()
    await page.getByRole('button', { name: 'สุ่มอีกครั้ง' }).click()
    await expect(page.locator('.random-card')).toBeVisible({ timeout: 20_000 })
  })

  test('a sealed capsule shows its teaser but not its content, and sharing warns about localhost', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const href = await findCapsuleHref(page, { status: 'locked' })
    await waitForApp(page, href)
    await expect(page.locator('.sealed-panel')).toBeVisible()
    await expect(page.locator('.capsule-hero h1')).toBeVisible()
    await expect(page.locator('.album')).toHaveCount(0)
    await expect(page.locator('.story-text')).toHaveCount(0)
    await expect(page.getByRole('timer').first()).toBeVisible()

    await page.getByRole('button', { name: 'คัดลอกลิงก์' }).click()
    const toast = page.locator('.toast').first()
    await expect(toast).toContainText('คัดลอกลิงก์แล้ว')
    await expect(toast).toContainText('ไม่ใช่ลิงก์แชร์ข้ามเครื่อง')
  })

  test('deep link to a private capsule never reveals its title', async ({ page }) => {
    await loginAs(page, 'maikanok')
    const privateCapsules = await page.evaluate(async () => {
      const request = indexedDB.open('public-time-capsule')
      const db: IDBDatabase = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const tx = db.transaction('capsules', 'readonly')
      const store = tx.objectStore('capsules')
      const all: Array<{ id: string; visibility: string; title: string }> = await new Promise(
        (resolve, reject) => {
          const req = store.getAll()
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        },
      )
      return all.filter((capsule) => capsule.visibility === 'private')
    })
    expect(privateCapsules.length).toBeGreaterThan(0)
    const privateTitle = privateCapsules[0].title
    await logout(page)
    await waitForApp(page, `/capsule/${privateCapsules[0].id}`)
    await expect(page.getByText('แคปซูลนี้เป็นส่วนตัว')).toBeVisible()
    const body = await page.locator('body').innerText()
    expect(body).not.toContain(privateTitle)
  })
})
