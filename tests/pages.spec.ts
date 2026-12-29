import { expect, test } from '@playwright/test'

test('boots from the static build and accepts touch and keyboard input', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url())
  })

  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Reasoning Quest' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Lab robot' })).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Up' }).tap()
  await expect(page.getByRole('status')).toContainText('clockwise')
  await page.getByRole('button', { name: 'Left' }).press('Enter')
  await expect(page.getByRole('status')).toContainText('quarter turn')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Left' })).toBeEnabled()
  expect(errors).toEqual([])
})

test('a correct answer lets the player advance, finish and replay the quest', async ({ page }) => {
  await page.goto('./')
  const next = page.getByRole('button', { name: 'Next question' })
  await page.getByRole('button', { name: 'Left' }).tap()
  await expect(next).toBeInViewport({ ratio: 1 })
  await next.tap()

  await expect(page.getByText('2 of 3')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Which number comes next?' })).toBeFocused()
  await expect(next).toBeDisabled()
  await expect(page.locator('[aria-pressed=true]')).toHaveCount(0)
  await page.getByRole('button', { name: '20' }).press('Enter')
  await expect(page.getByRole('status')).toContainText('14 + 6 = 20')
  await next.press('Enter')

  const finish = page.getByRole('button', { name: 'Finish quest' })
  await expect(finish).toBeDisabled()
  await page.getByRole('button', { name: 'Harp' }).tap()
  await expect(page.getByRole('status')).toContainText('instrument')
  await finish.tap()
  await expect(page.getByRole('heading', { name: 'Quest complete!' })).toBeVisible()
  await page.getByRole('button', { name: 'Play again' }).tap()
  await expect(page.getByRole('heading', { name: 'Which way next?' })).toBeFocused()
  await expect(next).toBeDisabled()
  await expect(page.locator('[aria-pressed=true]')).toHaveCount(0)
})

test('a wrong answer gives an explanation without blocking the next question', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  const next = page.getByRole('button', { name: 'Next question' })
  await expect(next).toBeDisabled()
  await page.getByRole('button', { name: 'Up' }).tap()
  await expect(page.getByRole('status')).toContainText('clockwise')
  await expect(next).toBeInViewport({ ratio: 1 })
  await next.tap()
  await expect(page.getByRole('heading', { name: 'Which number comes next?' })).toBeVisible()
  await expect(page.getByRole('status')).not.toContainText('clockwise')
})

for (const path of ['upgrade', 'upgrade/']) {
  test(`${path} loads a fresh app without touching stored data`, async ({ page, baseURL }) => {
    await page.goto('./')
    await page.evaluate(() => {
      localStorage.setItem('reasoning-quest:progress', '{"version":1,"checkpoint":2}')
      localStorage.setItem('other-app', 'keep')
    })
    const before = await page.evaluate(() => ({ ...localStorage }))
    const fresh = page.waitForRequest(
      (request) =>
        request.isNavigationRequest() && new URL(request.url()).searchParams.has('refresh'),
    )
    await page.goto(path)
    await fresh
    await expect(page).toHaveURL(baseURL!)
    await expect(page.getByRole('heading', { name: 'Reasoning Quest' })).toBeVisible()
    expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(before)
  })
}
