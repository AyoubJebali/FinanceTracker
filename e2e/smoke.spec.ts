import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Fixed date, so "this month" and "last month" never depend on when the tests run
const TODAY = new Date('2026-12-15T12:00:00')

const row = (id: string, date: string, amount: number, categoryId: string, description: string, type = 'expense') =>
  ({ id, date, amount, categoryId, description, type, isRecurring: false })

const STATEMENT = [
  row('a', '2026-11-03', 20, 'cat-groceries', 'Corner Shop'),
  row('b', '2026-12-01', 500, 'cat-rent', 'Rent'),
  row('c', '2026-12-03', 30, 'cat-groceries', 'Corner Shop'),
  row('d', '2026-12-05', 8.5, 'cat-groceries', 'Corner Shop'),
  row('e', '2026-12-06', 200, 'cat-transfer', 'To savings account'),
  row('f', '2026-12-10', 1000, 'cat-income', 'Salary', 'income'),
]

const file = (name: string, content: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(content) })
const importFile = (page: Page, name: string, content: string) =>
  page.getByLabel('Import transactions file').setInputFiles(file(name, content))
const goTo = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click()

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(TODAY)
  await page.goto('/')
})

test('imports a statement and shows overspending', async ({ page }) => {
  await expect(page.getByText('Nothing here yet')).toBeVisible()
  await importFile(page, 'statement.json', JSON.stringify(STATEMENT))

  // Rent and the transfer are left out: 30 + 8.50 now, against 20 last month
  await expect(page.getByText('$18.50 more than November by this day')).toBeVisible()
  await expect(page.getByRole('img', { name: /Running total/ })).toBeVisible()
  await expect(page.getByText('2 times, about $19.25 each')).toBeVisible()

  await page.reload()
  await expect(page.getByText('$18.50 more than November by this day')).toBeVisible()
})

test('adds, edits and deletes a transaction', async ({ page }) => {
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Add' }).click()
  await expect(dialog.getByRole('alert')).toHaveCount(2)

  await page.getByLabel('Amount').fill('3,50')
  await page.getByLabel('What was it?').fill('Bakery')
  await dialog.getByRole('button', { name: 'Dining' }).click()
  await dialog.getByRole('button', { name: 'Add' }).click()
  await expect(dialog).toBeHidden()

  await goTo(page, 'Transactions')
  await page.getByRole('button', { name: /Bakery.*\$3\.50/ }).click()
  await page.getByLabel('Amount').fill('4')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: /Bakery.*\$4\.00/ }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Nothing here yet')).toBeVisible()
})

test('shows only recurring payments', async ({ page }) => {
  await importFile(page, 'statement.json', JSON.stringify(STATEMENT))
  await page.getByRole('link', { name: 'Fixed costs' }).click()
  await expect(page.getByLabel('Filter')).toHaveValue('recurring')
  await expect(page.getByText('1 recurring payment · $500.00 in December')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Rent/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Corner Shop/ })).toHaveCount(0)

  await page.getByLabel('Filter').selectOption('all')
  await expect(page.getByText('5 transactions')).toBeVisible()
})

test('a backup restores everything', async ({ page }) => {
  await importFile(page, 'statement.json', JSON.stringify(STATEMENT))
  await goTo(page, 'Budgets')
  await page.getByLabel('Monthly limit for Groceries').fill('35')
  await page.getByLabel('Monthly limit for Groceries').press('Enter')

  await goTo(page, 'Settings')
  await page.getByLabel('Currency').selectOption('EUR')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  const backup = await readFile(await (await download).path(), 'utf8')

  await page.evaluate(() => localStorage.clear())
  await page.goto('/')
  await importFile(page, 'backup.json', backup)
  await page.getByRole('button', { name: 'Replace everything' }).click()

  await expect(page.getByText('€18.50 more than November by this day')).toBeVisible()
  await expect(page.getByText('Groceries is €3.50 over your limit')).toBeVisible()
})

test('rejects a broken file without changing anything', async ({ page }) => {
  await importFile(page, 'broken.json', '{"app":"finance-tracker","version":1}')
  await expect(page.getByRole('dialog')).toContainText('Import failed')
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(page.getByText('Nothing here yet')).toBeVisible()
})

for (const path of ['/', '/transactions', '/budgets', '/settings', '/auth', '/reset-password', '/no-such-page']) {
  test(`${path} is accessible, fits the screen and loads nothing from other sites`, async ({ page, baseURL }) => {
    const external: string[] = []
    page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL!)) external.push(r.url()) })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))

    await importFile(page, 'statement.json', JSON.stringify(STATEMENT))
    await expect(page.getByText('What changed')).toBeVisible()
    await page.goto(path)
    await expect(page.getByRole('heading').first()).toBeAttached()

    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect(external).toEqual([])
    expect(errors).toEqual([])
  })
}

test('dialogs are accessible', async ({ page }) => {
  const audit = async () => {
    // Let the dialog finish fading in, or its text is measured half transparent
    await page.waitForTimeout(400)
    const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
  }
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByLabel('Amount')).toBeFocused()
  await audit()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  await goTo(page, 'Settings')
  await page.getByRole('button', { name: 'Add category' }).click()
  await audit()
})
