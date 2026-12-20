import { test, expect } from '@playwright/test'

test('Tickets, popcorn refills, simultaneous shows and reopening a full house', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.addInitScript(() => {
    Math.random = () => 0
  })
  await page.goto('/games/plex/')
  const doors = page.locator('.door')
  const machine = page.locator('#machine')
  const ticket = page.locator('#ticket')
  await expect(doors).toHaveCount(4)
  await expect(doors.first()).toBeDisabled()
  for (let i = 0; i < 12; i++) {
    await expect(ticket).toContainText('Theater ' + (Math.floor(i / 3) + 1))
    await ticket.click()
    await expect(ticket).toBeDisabled()
    if (!i) {
      await page.reload()
      await expect(ticket).toBeDisabled()
    }
    if (i % 4 === 0) {
      await expect(machine).toContainText('0 / 4')
      await machine.click()
      await expect(machine).toBeDisabled()
      await page.clock.fastForward(2000)
    }
    await expect(machine).toContainText(4 - (i % 4) + ' / 4')
    await machine.click()
    await expect(page.locator('#stats')).toContainText(i + 1 + ' guest')
    if (i % 3 === 2)
      await expect(doors.nth(Math.floor(i / 3))).toContainText('Start')
  }
  await expect(ticket).toHaveCount(0)
  await expect(page.locator('#request')).toContainText('Full house')
  for (const door of await doors.all()) await door.click()
  await expect(page.locator('#request')).toContainText('All movies playing')
  await page.reload()
  await expect(doors.first()).toBeDisabled()
  await page.clock.fastForward(12500)
  await expect(page.locator('[data-phase=clean]')).toHaveCount(4)
  await doors.nth(2).click()
  await expect(doors.nth(2)).toBeDisabled()
  await expect(doors.nth(2)).toHaveAccessibleName(/cleaning 3s/)
  await page.clock.fastForward(1500)
  await page.reload()
  await expect(doors.nth(2)).toBeDisabled()
  await expect(ticket).toHaveCount(0)
  await expect(page.locator('#stats')).toContainText('180 pts')
  await page.clock.fastForward(1500)
  await expect(doors.nth(2)).toContainText('0 / 3')
  await expect(ticket).toContainText('Boo Manor')
  await expect(page.locator('#stats')).toContainText('205 pts')
})

for (const width of [320, 390, 768, 1366]) {
  test('Ticket and machine at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 768 })
    await page.goto('/')
    await page.getByRole('link', { name: /Pocket Plex/ }).click()
    await expect(page.locator('#customer')).toBeVisible()
    await page.locator('#machine').click()
    await expect(page.locator('#action')).toHaveText('Serve')
    await page.locator('#machine').click()
    await expect(page.locator('#stock')).toHaveText('3 / 4')
    await expect(page.locator('#snack')).toBeHidden()
    await page.locator('#ticket').click()
    await expect(page.locator('#stats')).toContainText('15 pts')
    await expect(page.locator('#ticket')).toBeEnabled()
    await expect(page.locator('[data-label="1 / 3"]')).toHaveCount(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width)
    await page.locator('.home').click()
    await expect(page.locator('nav a')).toHaveCount(3)
  })
}
