import { expect, test } from '@playwright/test';

test('login shows the form when signed out and goes home when signed in', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#email').fill('regular@example.test');
  await page.locator('#password').fill('local-test-password');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/home');

  await page.goto('/login');
  await page.waitForURL('/home');
  await expect(page.getByRole('link', { name: /Refresh League Cup/ })).toBeVisible();
  await expect(page.locator('#password')).toHaveCount(0);

  // Without a session, the form is back and nothing bounces.
  await page.context().clearCookies();
  await page.goto('/login');
  await expect(page.locator('#password')).toBeVisible();
  await expect(page).toHaveURL('/login');
});
