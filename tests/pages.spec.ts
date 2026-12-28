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
