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

test('explicit sign-in stays available during recovery', async ({ page }) => {
  await page.goto('/login?recover=1');
  await expect(page.locator('#password')).toBeVisible();
});

test.describe('session changes across tabs', () => {
  test.use({ locale: 'en-US' });
  test('a second tab loses private rows on logout even with blocked theme storage', async ({ page, context }) => {
    await page.goto('/login');
    await page.locator('#email').fill('regular@example.test');
    await page.locator('#password').fill('local-test-password');
    await page.locator('button[type=submit]').click();
    await page.waitForURL('/home');
    const other = await context.newPage();
    await other.goto('/home');
    await expect(other.getByRole('link', { name: /Refresh League Cup/ })).toBeVisible();
    await page.bringToFront();
    await page.evaluate(() => {
      const remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function(key) {
        if (key === 'darkMode') throw new DOMException('Storage unavailable');
        remove.call(this, key);
      };
    });
    await page.getByRole('button', { name: 'Refresh Player' }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await page.waitForURL('/');
    await other.bringToFront();
    await expect(other.locator('#password')).toBeVisible();
    await expect(other.getByRole('link', { name: /Refresh League Cup/ })).toHaveCount(0);
  });
});
