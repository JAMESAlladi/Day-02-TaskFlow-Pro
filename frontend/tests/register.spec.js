import { test, expect } from '@playwright/test'

test.use({ channel: 'chrome' })
test('registration validates passwords and returns to sign in', async ({ page }) => {
  let requests = 0
  await page.route('**/api/auth/register/', route => {
    requests++
    return route.fulfill(requests === 1
      ? { status: 400, json: { email: ['Email already registered.'] } }
      : { status: 201, json: { id: 'user' } })
  })
  await page.goto('http://127.0.0.1:5173/')
  const create = page.getByRole('button', { name: 'Create account' })
  await create.click()
  await page.getByLabel('Email').fill('used@example.org')
  const password = page.getByLabel('Password', { exact: true })
  await password.fill('test-password')
  await page.getByLabel('Confirm password').fill('different')
  await create.click()
  await expect(page.getByRole('alert')).toContainText('do not match')
  expect(requests).toBe(0)
  await page.getByLabel('Confirm password').fill('test-password')
  await create.click()
  await expect(page.getByRole('alert')).toContainText('already registered')
  await page.getByLabel('Email').fill('new@example.org')
  await create.click()
  await expect(page.getByRole('status')).toContainText('Account created')
  await expect(page.getByLabel('Email')).toHaveValue('new@example.org')
  await expect(password).toHaveValue('')
})
