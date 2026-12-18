import { expect, test } from '@playwright/test'
import { createCapsule, loginAs } from './helpers'

test.describe('creator wizard', () => {
  test('creates a capsule with media, seals it, and locked content stays hidden after reload', async ({
    page,
  }) => {
    await loginAs(page, 'maikanok')
    const url = await createCapsule(page, {
      title: 'แคปซูลทดสอบอัตโนมัติ',
      text: 'ข้อความลับสำหรับทดสอบ E2E: ท้องฟ้าเหนือหลังคาไม่เคยเงียบ',
      withImage: true,
      unlockLabel: 'อีก 1 สัปดาห์',
    })
    await expect(page.locator('.sealed-panel')).toBeVisible()
    await expect(page.locator('.album')).toHaveCount(0)

    await page.reload()
    await expect(page.locator('.sealed-panel')).toBeVisible()
    const body = await page.locator('body').innerText()
    expect(body).not.toContain('ท้องฟ้าเหนือหลังคาไม่เคยเงียบ')
    expect(body).toContain('แคปซูลทดสอบอัตโนมัติ')
    expect(url).toContain('/capsule/')
  })

  test('draft autosaves, survives a reload, and is removable', async ({ page }) => {
    await loginAs(page, 'noppadol')
    await page.goto('/create')
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await page.getByRole('button', { name: 'ข้อความ' }).first().click()
    await page.getByLabel('ข้อความในบล็อก').fill('ร่างที่ต้องอยู่รอดหลังรีโหลด')
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await page.getByLabel('ชื่อแคปซูล').fill('ฉบับร่างทดสอบ E2E')
    await page.getByLabel('คำโปรย').fill('คำโปรยของฉบับร่างที่ต้องอยู่รอดหลังรีโหลด')
    await expect(page).toHaveURL(/\/create\/draft_/, { timeout: 15_000 })
    // Autosave is debounced; let the last write land before reloading.
    await page.waitForTimeout(1500)
    const draftUrl = page.url()

    await page.reload()
    await expect(page.locator('.page-loader')).toHaveCount(0)
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await expect(page.getByLabel('ข้อความในบล็อก')).toHaveValue('ร่างที่ต้องอยู่รอดหลังรีโหลด')
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await expect(page.getByLabel('ชื่อแคปซูล')).toHaveValue('ฉบับร่างทดสอบ E2E')

    await page.goto('/drafts')
    await expect(page.getByText('ฉบับร่างทดสอบ E2E')).toBeVisible()
    await page.getByRole('button', { name: /ลบฉบับร่าง/ }).first().click()
    await page.getByRole('dialog').getByRole('button', { name: 'ลบฉบับร่าง' }).click()
    await expect(page.getByText('ยังไม่มีฉบับร่าง')).toBeVisible()
    await page.goto(draftUrl)
    await expect(page.getByText('ไม่พบฉบับร่างนี้')).toBeVisible()
  })

  test('blocks can be reordered with the keyboard and by drag and drop', async ({ page }) => {
    await loginAs(page, 'jinjira')
    await page.goto('/create')
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await page.getByRole('button', { name: 'ข้อความ' }).first().click()
    await page.getByLabel('ข้อความในบล็อก').fill('บล็อกแรก')
    await page.getByRole('button', { name: 'ข้อความ' }).first().click()
    const second = page.getByLabel('ข้อความในบล็อก').nth(1)
    await second.fill('บล็อกที่สอง')

    await page.getByRole('button', { name: 'ย้ายบล็อกขึ้น' }).nth(1).click()
    await expect(page.getByLabel('ข้อความในบล็อก').first()).toHaveValue('บล็อกที่สอง')
    await expect(page.getByLabel('ข้อความในบล็อก').nth(1)).toHaveValue('บล็อกแรก')

    // Drag the first block below the second one (mouse path), then verify order.
    const cards = page.locator('.block-card')
    await cards.nth(0).dragTo(cards.nth(1))
    await page.waitForTimeout(500)
    await expect(page.getByLabel('ข้อความในบล็อก').first()).toHaveValue('บล็อกแรก')
    await expect(page.getByLabel('ข้อความในบล็อก').nth(1)).toHaveValue('บล็อกที่สอง')
  })

  test('sealed capsules expose no editing affordance and drafts are gone', async ({ page }) => {
    await loginAs(page, 'maikanok')
    await createCapsule(page, { title: 'แคปซูลที่ผนึกแล้วห้ามแก้', unlockLabel: 'อีก 1 สัปดาห์' })
    await expect(page.locator('.sealed-panel')).toBeVisible()
    await expect(page.getByRole('button', { name: /แก้ไข/ })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /แก้ไข/ })).toHaveCount(0)
    await page.goto('/drafts')
    const draftCount = await page.locator('.draft-item').count()
    expect(draftCount).toBe(0)
  })

  test('dev mode preview unlock reveals content without persisting it', async ({ page }) => {
    await loginAs(page, 'maikanok')
    const url = await createCapsule(page, {
      title: 'แคปซูลสำหรับพรีวิว',
      text: 'เนื้อหาที่จะเห็นในโหมดพรีวิวเท่านั้น',
      unlockLabel: 'อีก 1 สัปดาห์',
    })
    await expect(page.locator('.sealed-panel')).toBeVisible()

    await page.goto('/settings')
    const devRow = page.locator('.settings-row', { hasText: 'Dev Mode' })
    const devToggle = devRow.getByRole('button')
    if ((await devToggle.innerText()).includes('ปิด')) await devToggle.click()

    await page.goto(url)
    await page.getByRole('button', { name: 'ดูตัวอย่างการเปิด (Dev Mode)' }).click()
    await expect(page.locator('.time-banner--preview')).toBeVisible()
    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('เนื้อหาที่จะเห็นในโหมดพรีวิวเท่านั้น')).toBeVisible()

    await page.reload()
    await expect(page.locator('.time-banner--preview')).toHaveCount(0)
    await expect(page.locator('.sealed-panel')).toBeVisible()
    await expect(page.locator('.album')).toHaveCount(0)
  })

  test('validation blocks sealing without content and shows Thai errors', async ({ page }) => {
    await loginAs(page, 'jinjira')
    await page.goto('/create')
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await page.getByRole('button', { name: 'ถัดไป' }).click()
    await expect(page.getByText('เพิ่มเนื้อหาอย่างน้อย 1 บล็อกก่อนไปขั้นต่อไป')).toBeVisible()
  })
})
