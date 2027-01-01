import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });

test('the sidebar shows the screen name, and the email only inside its menu', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#email').fill('regular@example.test');
  await page.locator('input[type=password]').fill('local-test');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/home');

  const account = page.getByRole('button', { name: 'Refresh Player' });
  await expect(account).toBeVisible();
  await expect(page.getByText('regular@example.test')).toHaveCount(0);

  await account.click();
  await expect(page.getByRole('menu').getByText('regular@example.test')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Preferences' })).toBeVisible();
});
