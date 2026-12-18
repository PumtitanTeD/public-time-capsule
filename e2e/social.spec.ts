import { expect, test } from '@playwright/test'
import { createCapsule, findCapsuleHref, loginAs, waitForApp } from './helpers'

test.describe('social and series', () => {
  test('following updates the profile counts and blocks self-follow', async ({ page }) => {
    await loginAs(page, 'jinjira')
    await waitForApp(page, '/u/noppadol')
    await expect(page.locator('.profile-head__name')).toHaveText('นพ นพดล')
    const followButton = page.getByRole('button', { name: 'ติดตาม', exact: true })
    await followButton.click()
    await expect(page.getByRole('button', { name: 'ติดตามอยู่' })).toBeVisible()
    await expect(page.locator('.profile-stats')).toContainText('ผู้ติดตาม')

    await page.goto('/u/jinjira')
    await expect(page.getByRole('button', { name: 'ติดตาม', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'แก้ไขโปรไฟล์' })).toBeVisible()
  })

  test('series lists episodes in order and a new episode can be appended', async ({ page }) => {
    await loginAs(page, 'maikanok')
    await waitForApp(page, '/series/seed_series_s1')
    const before = await page.locator('.series-episode').count()

    const url = await createCapsule(page, {
      title: 'ตอนใหม่ที่เพิ่มต่อท้ายซีรีส์',
      seriesId: 'seed_series_s1',
      unlockLabel: 'อีก 1 วัน',
    })
    await expect(page.locator('.sealed-panel')).toBeVisible()
    const seriesLink = page.locator('a.series-nav__item').first()
    await expect(seriesLink).toBeVisible({ timeout: 10_000 })
    await seriesLink.click()
    await expect(page).toHaveURL(/\/series\/seed_series_s1/)
    await expect(page.locator('.series-episode')).toHaveCount(before + 1)
    await expect(page.locator('.series-episode__title').last()).toHaveText(
      'ตอนใหม่ที่เพิ่มต่อท้ายซีรีส์',
    )
    expect(url).toContain('/capsule/')
  })

  test('sealed capsule shows previous and next episode links once it opens', async ({ page }) => {
    await waitForApp(page, '/series/seed_series_s1')
    await page.locator('.series-episode').nth(1).click()
    await expect(page.locator('.sealed-panel')).toBeVisible()

    await page.goto('/settings')
    await page.getByRole('button', { name: '+30 วัน', exact: true }).click()
    await page.goBack()
    await page.waitForTimeout(800)
    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('ตอนก่อนหน้า')).toBeVisible()
    await expect(page.getByText('ตอนถัดไป')).toBeVisible()
  })

  test('copy link warns that localhost links cannot be shared across machines', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const href = await findCapsuleHref(page, { status: 'open' })
    await waitForApp(page, href)
    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'คัดลอกลิงก์' }).click()
    await expect(page.locator('.toast').first()).toContainText('ไม่ใช่ลิงก์แชร์ข้ามเครื่อง')
    const clipboard = await page.evaluate(() => navigator.clipboard.readText())
    expect(clipboard).toContain('/capsule/')
  })

  test('profile shows only capsules the viewer may see', async ({ page }) => {
    await waitForApp(page, '/u/jinjira')
    const guestCount = await page.locator('.capsule-card').count()
    await loginAs(page, 'jinjira')
    await page.goto('/u/jinjira')
    await expect(page.locator('.capsule-card').first()).toBeVisible()
    const ownerCount = await page.locator('.capsule-card').count()
    expect(ownerCount).toBeGreaterThanOrEqual(guestCount)
  })
})
