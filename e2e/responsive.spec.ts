import { expect, test } from '@playwright/test'
import { loginAs, waitForApp } from './helpers'

test.describe('responsive layout and motion fallbacks', () => {
  test('mobile header menu, hero and wizard fit the viewport without horizontal scroll', async ({
    page,
  }) => {
    await waitForApp(page)
    const menu = page.getByRole('button', { name: 'เปิดเมนู' })
    await expect(menu).toBeVisible()
    await menu.click()
    const mobileNav = page.locator('#mobile-nav')
    await expect(mobileNav).toBeVisible()
    await mobileNav.getByRole('link', { name: 'สำรวจ' }).click()
    await expect(page).toHaveURL(/\/explore/)
    await expect(page.locator('.capsule-card').first()).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(1)

    await loginAs(page, 'jinjira')
    await page.goto('/create')
    await expect(page.getByRole('heading', { name: 'ผนึกแคปซูลใหม่' })).toBeVisible()
    const wizardOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(wizardOverflow).toBeLessThanOrEqual(1)
  })

  test('reduced motion swaps the WebGL vessel for a static illustrated fallback', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await waitForApp(page)
    await expect(page.getByRole('heading', { name: /ฝากความทรงจำ/ })).toBeVisible()
    await expect(page.locator('.vessel-fallback')).toBeVisible()
    await expect(page.locator('.vessel-stage__canvas')).toHaveCount(0)
    await expect(page.getByText('ภาพนิ่ง (WebGL ไม่พร้อมใช้งาน)').first()).toBeVisible()
  })

  test('missing WebGL is detected and the page still works', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        contextId: string,
        options?: unknown,
      ) {
        if (contextId === 'webgl' || contextId === 'webgl2' || contextId === 'experimental-webgl') {
          return null
        }
        return original.call(this, contextId as never, options as never)
      } as typeof HTMLCanvasElement.prototype.getContext
    })
    await waitForApp(page)
    await expect(page.locator('.vessel-fallback')).toBeVisible()
    await expect(page.locator('.capsule-card').first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'สำรวจแคปซูล' }).first()).toBeVisible()
  })

})
