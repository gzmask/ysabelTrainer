import { expect, test } from '@playwright/test'

test('daily quest, hint, retry, resume, finish and replay on a small screen', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Reasoning Quest' })).toBeVisible()
  await button("Today's Quest").tap()
  const choices = page.locator('.choices button')
  const question = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('reasoning-quest:progress')!).sessions.at(-1).attempts[0]
          .question,
    )
  const first = await question()
  await button('Hint').tap()
  await button('Another hint').tap()
  await choices.first().tap()
  await expect(button('Next question')).toBeEnabled()
  await page.reload()
  await expect(page.locator('[aria-pressed=true]')).toHaveCount(1)
  await button('Next question').press('Enter')
  await expect(button('Next question')).toBeDisabled()
  await button('Pause').tap()
  await button('Continue quest').tap()
  for (let n = 2; n <= 5; n++) {
    await expect(page.getByText(new RegExp(n + ' of 5'))).toBeVisible()
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
    await choices.first().press('Enter')
    await button(n === 5 ? 'Finish quest' : 'Next question').tap()
  }
  await expect(page.getByRole('heading', { name: 'Quest complete!' })).toBeVisible()
  await page.reload()
  await button('Play another').tap()
  expect((await question()).clues).not.toEqual(first.clues)
  expect(errors).toEqual([])
})

test('Review opens before the first answer and does not spoil a paused puzzle', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await expect(button('Review')).toBeEnabled()
  await button('Review').press('Enter')
  await expect(page.getByText(/No answers yet/)).toBeVisible()
  await button("Today's Quest").tap()
  await button('Pause').tap()
  await button('Review').tap()
  await expect(page.getByText(/No answers yet/)).toBeVisible()
  await button('Continue quest').tap()
  await expect(button('Next question')).toBeDisabled()
})

test('Review shows past answers without changing progress when all nine skills are caught up', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const stored = () => page.evaluate(() => localStorage.getItem('reasoning-quest:progress')!)
  await page.goto('./')
  for (let round = 0; round < 2; round++) {
    await button("Today's Quest").tap()
    for (let n = 1; n <= 5; n++) {
      const q = JSON.parse(await stored())
        .sessions.at(-1)
        .attempts.at(-1).question
      await page.locator('.choices button').nth(q.correct).tap()
      await button(n === 5 ? 'Finish quest' : 'Next question').tap()
    }
    await button('Done for today').tap()
  }
  await expect(page.getByText('3 of 3 skills explored')).toHaveCount(3)
  const snapshot = await stored()
  const attempts = JSON.parse(snapshot).sessions.at(-1).attempts
  await expect(button('Review')).toBeEnabled()
  await button('Review').tap()
  await expect(page.getByText(attempts.at(-1).question.explanation)).toBeVisible()
  await button('Older puzzle').tap()
  await expect(page.getByText(attempts.at(-2).question.explanation)).toBeVisible()
  await button('Newer puzzle').tap()
  await expect(page.getByText(attempts.at(-1).question.explanation)).toBeVisible()
  await button('Home').tap()
  expect(await stored()).toBe(snapshot)
})

test('all nine free-practice categories open; wrong answers allow progress and review', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  page.on('dialog', (d) => d.accept())
  await page.goto('./')
  for (const name of [
    'Word analogies',
    'Sentence completion',
    'Word groups',
    'Number analogies',
    'Number puzzles',
    'Number series',
    'Figure matrices',
    'Paper folding',
    'Figure groups',
  ]) {
    await page.getByRole('button', { name: 'Free practice', exact: true }).click()
    await page.getByRole('button', { name, exact: true }).click()
    const choices = page.locator('.choices button')
    await expect(choices).toHaveCount(4)
    const wrong = await page.evaluate(() => {
      const p = JSON.parse(localStorage.getItem('reasoning-quest:progress')!)
      return (p.sessions.at(-1).attempts[0].question.correct + 1) % 4
    })
    await choices.nth(wrong).tap()
    await expect(page.getByRole('status')).toContainText(/Look|rule|answer|Try|Notice/i)
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: 'Next question' }).tap()
    await page.getByRole('button', { name: 'Pause' }).tap()
  }
  await page.getByRole('button', { name: /Review/ }).tap()
  await expect(page.locator('.choices button')).toHaveCount(4)
})

test('parent export/import validates, backs up and restores the exact checkpoint', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('button', { name: "Today's Quest" }).click()
  await page.locator('.choices button').first().tap()
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Parent view' }).click()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export progress' }).click()
  const file = await (await downloaded).path()
  const stored = () => page.evaluate(() => localStorage.getItem('reasoning-quest:progress'))
  const snapshot = await stored()
  await page.locator('input[type=file]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schemaVersion":999}'),
  })
  await expect(page.getByText(/cannot import/i)).toBeVisible()
  expect(await stored()).toBe(snapshot)
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Reset progress' }).click()
  expect(await stored()).not.toBe(snapshot)
  expect(await page.evaluate(() => localStorage.getItem('reasoning-quest:progress:backup'))).toBe(
    snapshot,
  )
  await page.locator('input[type=file]').setInputFiles(file)
  await page.getByRole('button', { name: 'Confirm import' }).click()
  expect(JSON.parse((await stored())!)).toEqual(JSON.parse(snapshot!))
})

test('an unreadable save is never overwritten by starting a set', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() =>
    localStorage.setItem('reasoning-quest:progress', '{"schemaVersion":888}'),
  )
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('not been overwritten')
  await page.getByRole('button', { name: "Today's Quest" }).tap()
  await page.locator('.choices button').first().tap()
  await expect(page.getByRole('alert')).toContainText('memory only')
  expect(await page.evaluate(() => localStorage.getItem('reasoning-quest:progress'))).toBe(
    '{"schemaVersion":888}',
  )
})

test('reduced motion survives reload and folds can be unfolded one step at a time', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await button('Parent view').tap()
  await page.getByRole('checkbox', { name: 'Reduce motion' }).check()
  await page.reload()
  await expect(page.locator('main')).toHaveClass('still')
  await button('Free practice').tap()
  await button('Paper folding').tap()
  const holes = page.locator('.paper circle')
  await expect(holes).toHaveCount(1)
  await page.locator('.choices button').first().tap()
  await button('Unfold one step').tap()
  await expect(holes).toHaveCount(2)
  await button('Unfold one step').tap()
  await expect(holes).toHaveCount(4)
  await button('Fold again').tap()
  await expect(holes).toHaveCount(1)
})

for (const path of ['upgrade', 'upgrade/']) {
  test(path + ' preserves a real session and unrelated data', async ({ page, baseURL }) => {
    await page.goto('./')
    await page.getByRole('button', { name: "Today's Quest" }).click()
    await page.locator('.choices button').first().click()
    await page.evaluate(() => localStorage.setItem('other-app', 'keep'))
    const snapshot = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('reasoning-quest:progress')!))
    const before = await snapshot()
    const fresh = page.waitForRequest(
      (r) => r.isNavigationRequest() && new URL(r.url()).searchParams.has('refresh'),
    )
    await page.goto(path)
    await fresh
    await expect(page).toHaveURL(baseURL!)
    await expect(page.locator('[aria-pressed=true]')).toHaveCount(1)
    const after = await snapshot()
    // Leaving the page flushes the last interval spent reading feedback.
    const attempt = before.sessions[0].attempts[0]
    const flushed = after.sessions[0].attempts[0].feedbackMs
    expect(flushed).toBeGreaterThanOrEqual(attempt.feedbackMs)
    attempt.feedbackMs = flushed
    expect(after).toEqual(before)
    expect(await page.evaluate(() => localStorage.getItem('other-app'))).toBe('keep')
  })
}
