import { expect, test } from '@playwright/test'
import { findCapsuleHref, loginAs, resetTime, setTimeOffset, waitForApp } from './helpers'

test.describe('unlock engine and story experience', () => {
  test('a capsule unlocks when the clock crosses its unlock moment and re-locks when time goes back', async ({
    page,
  }) => {
    const href = await findCapsuleHref(page, { status: 'locked' })

    await waitForApp(page, href)
    await expect(page.getByRole('button', { name: 'เปิดแคปซูล' })).toHaveCount(0)
    await expect(page.locator('.sealed-panel')).toBeVisible()

    // +30 days covers every seeded locked capsule except the 100-year ones.
    await setTimeOffset(page, '+30 วัน')
    await page.goto(href)
    await expect(page.getByRole('button', { name: 'เปิดแคปซูล' })).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.time-banner--simulated')).toBeVisible()

    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.story-text').first()).toBeVisible()

    await resetTime(page)
    await page.goto(href)
    await expect(page.locator('.sealed-panel')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.album')).toHaveCount(0)
  })

  test('opening ritual reveals multi-page content, media blobs and reactions', async ({ page }) => {
    const href = await findCapsuleHref(page, { status: 'open' })
    await waitForApp(page, href)
    await expect(page.getByRole('button', { name: 'เปิดแคปซูล' })).toBeVisible()
    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.album__page-title')).toBeVisible()

    const tabs = page.locator('.album__tab')
    expect(await tabs.count()).toBeGreaterThanOrEqual(2)
    await tabs.nth(1).click()
    await expect(page.locator('.album__counter')).toContainText('2 /')

    const image = page.locator('.story-media__image').first()
    if ((await image.count()) > 0) {
      await expect(image).toBeVisible()
      const natural = await image.evaluate((node) => (node as HTMLImageElement).naturalWidth)
      expect(natural).toBeGreaterThan(0)
    }

    await page.locator('.album__tab').first().click()
    await page.getByRole('button', { name: 'หน้าถัดไป' }).click()
    await expect(page.locator('.album__counter')).toContainText('2 /')
    await page.getByRole('button', { name: 'ก่อนหน้า' }).click()
    await expect(page.locator('.album__counter')).toContainText('1 /')
  })

  test('guest sees a login prompt when reacting instead of a broken action', async ({ page }) => {
    const href = await findCapsuleHref(page, { status: 'open' })
    await waitForApp(page, href)
    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    await page.locator('.reaction').first().click()
    await expect(page).toHaveURL(/\/login/)

    await loginAs(page, 'visitor')
    await page.goto(href)
    await page.getByRole('button', { name: 'เปิดแคปซูล' }).click()
    await expect(page.locator('.album')).toBeVisible({ timeout: 20_000 })
    const heart = page.locator('.reaction[data-kind="heart"]')
    const before = Number((await heart.innerText()).trim())
    await heart.click()
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    await expect
      .poll(async () => Number((await heart.innerText()).trim()))
      .toBeGreaterThan(before)
    await heart.click()
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
  })

  test('expired capsules stay in the archive but hide their story', async ({ page }) => {
    const href = await findCapsuleHref(page, { status: 'expired' })
    await waitForApp(page, href)
    await expect(page.getByText('หน้าต่างการเปิดของแคปซูลนี้ปิดแล้ว')).toBeVisible()
    await expect(page.locator('.album')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'เปิดแคปซูล' })).toHaveCount(0)
  })

  test('100-year capsule counts down in years and cannot be opened early', async ({ page }) => {
    await waitForApp(page, '/explore?sort=longest-wait')
    const cards = page.locator('.capsule-card')
    await cards.last().click()
    await expect(page.locator('.sealed-panel')).toBeVisible()
    const timer = page.locator('.countdown').first()
    await expect(timer).toContainText('ปี')
    await expect(page.getByRole('button', { name: 'เปิดแคปซูล' })).toHaveCount(0)
  })
})
