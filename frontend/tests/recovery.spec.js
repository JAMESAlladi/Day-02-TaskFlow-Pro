import { test, expect } from '@playwright/test'
test.use({ channel: 'chrome' })

test('request and use a password reset link', async ({page}) => {
  const base = 'http://127.0.0.1:5173/'
  await page.route('**/api/auth/reset/', route => route.fulfill({status: 202}))
  await page.route('**/api/auth/reset/confirm/', route => route.fulfill({status: 204}))
  await page.goto(base)
  await page.getByText('Forgot password?').click()
  await page.getByLabel('Email').fill('user@example.org')
  await page.getByText('Send reset link').click()
  await expect(page.getByRole('status')).toContainText('inbox')
  await page.goto('about:blank')
  await page.goto(base + '#reset=uid/token')
  await page.getByLabel('New password').fill('test-password')
  await page.getByLabel('Confirm password').fill('test-password')
  await page.getByText('Save new password').click()
  await expect(page.getByRole('status')).toContainText('Password updated')
  await page.getByText('Back to sign in').click()
  await expect(page.getByText('Sign in to TaskFlow')).toBeVisible()
})
