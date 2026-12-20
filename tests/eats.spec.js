import { test, expect } from '@playwright/test'

for (const width of [320, 390, 1024]) {
  test(`Eats shift and local progress at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 800 })
    await page.clock.install()
    await page.goto('/')
    const enter = () => page.getByRole('link', { name: /Pocket Eats/ }).click()
    await enter()
    await expect(page.locator('.pan')).toHaveCount(10)
    const pans = await page
      .locator('.pan')
      .evaluateAll((elements) =>
        elements.map((el) => el.getBoundingClientRect().toJSON()),
      )
    expect(
      pans.every(
        (pan) =>
          pan.top === pans[0].top &&
          pan.height > pan.width &&
          pan.right <= width,
      ),
    ).toBe(true)
    const ingredient = (name) => page.getByRole('button', { name, exact: true })
    const serve = page.locator('#serve')
    const ticket = page.locator('.order-item')
    await expect(serve).toBeDisabled()
    await page.locator('#help').click()
    await ingredient('Back to work').click()
    const initial = await ticket.allTextContents()
    const wrong = initial[0] === 'Rice' ? 'Lettuce' : 'Rice'
    await ingredient(wrong).click()
    await serve.click()
    await expect(page.locator('#message')).toContainText(
      'Use Reset and leave out ' + wrong,
    )
    await ingredient('Reset').click()
    await expect(serve).toBeDisabled()
    await ingredient(initial[0]).click()
    await page.locator('.home').click()
    await enter()
    await expect(ticket).toHaveText(initial)
    await expect(ingredient(initial[0])).toHaveAttribute('aria-pressed', 'true')
    await ingredient(initial[0]).click()
    await expect(ingredient(initial[0])).toHaveAttribute('aria-pressed', 'true')
    await expect(serve).toBeEnabled()
    for (let i = 0; i < 5; i++) {
      await expect(ticket).toHaveCount(3 + Math.floor(i / 2))
      const order = await ticket.allTextContents()
      expect(
        order.filter((item) => ['Rice', 'Lettuce'].includes(item)),
      ).toEqual([order[0]])
      expect(order).not.toContain('Onion')
      const meat = order[1]
      await ingredient(meat).click()
      for (const name of order.filter((name) => name !== meat))
        await ingredient(name).click()
      await expect(serve).toBeDisabled()
      await page.clock.fastForward(2000)
      await page.getByRole('button', { name: /^Flip/ }).click()
      await page.clock.fastForward(2000)
      await page.getByRole('button', { name: /^Add ·/ }).click()
      await expect(ingredient(meat)).toHaveAttribute('aria-pressed', 'true')
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true)
      await serve.click()
      await expect(page.locator('#stats')).toContainText(100 * i + 80 + ' pts')
      await page.reload()
      if (i === 4)
        await expect(page.locator('#ticket')).toContainText(
          '4 / 5 perfect bowls',
        )
      await serve.click()
    }
    await expect(page.locator('#stats')).toContainText('Shift 2')
    await expect(ticket).toHaveCount(4)
  })
}

test('Grill portions survive reload, serving and resetting a bowl', async ({
  page,
}) => {
  await page.clock.install()
  await page.goto('/games/eats/')
  const tray = (name) => page.getByRole('button', { name, exact: true })
  const grill = (i) => page.locator('.grate').nth(i)
  const [base, meat, topping] = await page
    .locator('.order-item')
    .allTextContents()
  await tray(meat).click()
  await tray(meat).click()
  await tray('Steak').click()
  await tray('Chicken').click()
  await expect(grill(0)).toBeDisabled()
  await expect(page.locator('.discard:visible')).toHaveCount(4)
  await tray('Chicken').click()
  await expect(page.locator('#message')).toContainText('Grill full')
  await page.clock.fastForward(60000)
  await page.reload()
  await expect(grill(0)).toHaveText('Flip')
  await grill(0).click()
  await expect(grill(0)).toBeDisabled()
  await grill(1).click()
  await page.clock.fastForward(2000)
  await page.reload()
  await grill(0).click()
  await expect(grill(1)).toHaveText('Ready')
  await tray(base).click()
  await tray(topping).click()
  await grill(2).click()
  await tray('Serve').click()
  await tray('Next customer').click()
  await expect(grill(1)).toHaveText('Add')
  await expect(grill(3)).toHaveText('Flip')
  await tray('Rice').click()
  await tray('Reset').click()
  await expect(page.locator('.discard:visible')).toHaveCount(3)
  await page.locator('.discard').nth(3).click()
  await expect(grill(3)).toHaveAccessibleName('Empty grill 4')
  await grill(1).click()
  await expect(page.locator('#bowl')).toHaveAccessibleName('Bowl with ' + meat)
})

for (const touch of [false, true]) {
  test(
    'Drag ingredients and grill meat with ' + (touch ? 'touch' : 'mouse'),
    async ({ browser }) => {
      const page = await browser.newPage({
        hasTouch: touch,
        isMobile: touch,
        viewport: touch
          ? { width: 320, height: 568 }
          : { width: 1280, height: 800 },
      })
      await page.clock.install()
      await page.goto('/games/eats/')
      const session = await page.context().newCDPSession(page)
      async function center(locator) {
        const { x, y, width, height } = await locator.boundingBox()
        return { x: x + width / 2, y: y + height / 2 }
      }
      async function drag(source, target) {
        if (!touch) return source.dragTo(target)
        const send = (type, touchPoints) =>
          session.send('Input.dispatchTouchEvent', { type, touchPoints })
        await send('touchStart', [await center(source)])
        await send('touchMove', [await center(target)])
        await send('touchEnd', [])
      }
      const tray = (name) => page.getByRole('button', { name, exact: true })
      const bowl = page.locator('#bowl')
      const spot = page.locator('.grate').nth(2)
      await drag(tray('Rice'), spot)
      await drag(tray('Steak'), bowl)
      await expect(bowl).toHaveAccessibleName('Empty bowl')
      await expect(page.locator('.discard:visible')).toHaveCount(0)
      await drag(tray('Chicken'), spot)
      await expect(spot).toHaveAccessibleName(/Chicken/)
      await drag(tray('Steak'), spot)
      await expect(page.locator('.discard:visible')).toHaveCount(1)
      await drag(tray('Rice'), bowl)
      await expect(bowl).toHaveAccessibleName('Bowl with Rice')
      await page.clock.fastForward(2000)
      await drag(spot, bowl)
      await expect(spot).toHaveText('Flip')
      await spot.click()
      await page.clock.fastForward(2000)
      await drag(spot, tray('Rice'))
      await expect(spot).toHaveText('Add')
      await drag(spot, bowl)
      await expect(bowl).toHaveAccessibleName('Bowl with Rice, Chicken')
      await expect(spot).toHaveAccessibleName('Empty grill 3')
      await page.close()
    },
  )
}

test('Ingredients and the base stay in the bowl until Reset', async ({
  page,
}) => {
  await page.goto('/games/eats/')
  const tray = (name) => page.getByRole('button', { name, exact: true })
  await expect(tray('Onion')).toHaveCount(0)
  await tray('Beans').click()
  await tray('Sour cream').click()
  await expect(tray('Serve')).toBeDisabled()
  await tray('Rice').click()
  await expect(tray('Serve')).toBeEnabled()
  await tray('Beans').click()
  await tray('Rice').click()
  await tray('Lettuce').click()
  await expect(page.locator('#bowl')).toHaveAccessibleName(
    'Bowl with Rice, Beans, Sour cream',
  )
  await tray('Reset').click()
  await expect(page.locator('#bowl')).toHaveAccessibleName('Empty bowl')
  await expect(tray('Serve')).toBeDisabled()
  await tray('Lettuce').click()
  await expect(page.locator('#bowl')).toHaveAccessibleName('Bowl with Lettuce')
})

test('Old orders upgrade and customers enter from left and leave to right', async ({
  page,
}) => {
  await page.goto('/games/eats/')
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('eats-v1'))
    delete save.menuVersion
    save.request = save.bowl = ['Beans', 'Chicken', 'Lettuce', 'Onion']
    localStorage.setItem('eats-v1', JSON.stringify(save))
  })
  await page.addInitScript(() => {
    window.moves = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      if (this.id === 'customer') window.moves.push(frames)
      return animate.call(this, frames, options)
    }
  })
  await page.reload()
  await expect(page.locator('.order-item')).toHaveText([
    'Lettuce',
    'Chicken',
    'Beans',
    'Sour cream',
  ])
  await page.locator('#serve').click()
  await page.locator('#serve').click()
  await expect(page.locator('#stats')).toContainText('Order 2')
  const moves = await page.evaluate(() => window.moves)
  expect(moves).toHaveLength(3)
  expect(moves[0][0].transform).toMatch(/translateX\(-/)
  expect(moves[1][1].transform).toMatch(/translateX\([1-9]/)
  expect(moves[2][0].transform).toMatch(/translateX\(-/)
})

test('Grills share a noise source and respect mute and side timers', async ({
  page,
}) => {
  await page.clock.install()
  await page.addInitScript(() => {
    window.sounds = []
    for (const [type, name] of [
      [AudioBufferSourceNode, 'noise'],
      [OscillatorNode, 'tone'],
    ]) {
      for (const action of ['start', 'stop']) {
        const method = type.prototype[action]
        type.prototype[action] = function (...args) {
          window.sounds.push(name + ' ' + action)
          return method.apply(this, args)
        }
      }
    }
  })
  await page.goto('/games/eats/')
  const sounds = () => page.evaluate(() => window.sounds)
  await page.getByRole('button', { name: 'Chicken' }).click()
  await page.getByRole('button', { name: 'Steak' }).click()
  expect(await sounds()).toEqual(['noise start'])
  await page.locator('#sound').click()
  expect(await sounds()).toEqual(['noise start', 'noise stop'])
  await page.locator('#sound').click()
  expect((await sounds()).at(-1)).toBe('noise start')
  await page.clock.fastForward(2000)
  expect((await sounds()).at(-1)).toBe('noise stop')
  await page.locator('.grate').first().click()
  await page.clock.fastForward(2000)
  expect((await sounds()).slice(-2)).toEqual(['noise start', 'noise stop'])
})

for (const reducedMotion of ['reduce', 'no-preference']) {
  test(
    'Restaurant changes shifts with motion set to ' + reducedMotion,
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      await page.goto('/games/eats/')
      await page.locator('#ingredients button').first().waitFor()
      await page.evaluate(() => {
        const save = JSON.parse(localStorage.getItem('eats-v1'))
        Object.assign(save, { index: 4, served: true, bowl: save.request })
        localStorage.setItem('eats-v1', JSON.stringify(save))
      })
      await page.reload()
      const night = page.locator('#nightfall')
      const next = page.locator('#serve')
      await expect(next).toHaveText('Next shift')
      await expect(night).toBeHidden()
      if (reducedMotion === 'reduce') {
        expect(
          await next.evaluate((button) => {
            button.click()
            return document
              .querySelector('#stats')
              .textContent.includes('Shift 2')
          }),
        ).toBe(true)
      } else {
        await next.click()
        await expect(night).toBeVisible()
        await expect(next).toBeDisabled()
        await expect(page.locator('#customer')).toBeHidden()
        await expect(night).toHaveCSS('opacity', '1')
      }
      await expect(page.locator('#stats')).toContainText('Shift 2')
      await expect(night).toBeHidden()
      await expect(page.locator('#customer')).toBeVisible()
      await expect(page.locator('#ticket')).toBeVisible()
    },
  )
}

test('Desktop play areas match Pocket Mart on tall and short screens', async ({
  page,
}) => {
  for (const [width, height, expected] of [
    [1440, 900, 1240],
    [1440, 800, 1140],
    [1100, 800, 1034],
  ]) {
    await page.setViewportSize({ width, height })
    for (const game of ['mart', 'eats']) {
      await page.goto('/games/' + game + '/')
      await page.locator('main button').first().waitFor()
      const rect = await page.locator('main').boundingBox()
      expect(rect.width).toBeCloseTo(expected, 1)
      expect(rect.x).toBeCloseTo((width - expected) / 2, 1)
    }
  }
})

test('Town button spacing matches across games', async ({ page }) => {
  for (const width of [320, 390, 740, 851, 900, 901, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    const gaps = []
    for (const game of ['mart', 'eats']) {
      await page.goto('/games/' + game + '/')
      await page.locator('main button').first().waitFor()
      gaps.push(await page.evaluate(() =>
        document.querySelector('h1').getBoundingClientRect().left -
        document.querySelector('.home').getBoundingClientRect().right
      ))
    }
    expect(gaps[1]).toBeCloseTo(gaps[0], 1)
  }
})
