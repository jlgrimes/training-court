import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

async function signIn(page: Page, role: 'invited' | 'revoked') {
  await page.goto('/login');
  await page.locator('#email').fill(`${role}@example.test`);
  await page.locator('#password').fill('local-test-password');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/home');
}

async function openGames(page: Page) {
  await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
  await expect(page.locator('#game-pokemon-tcg')).toBeVisible();
}

test('an invite allows opt-in, persistence, navigation and opt-out without changing Pokémon selections', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.install();
  await signIn(page, 'invited');
  const toggle = page.getByRole('switch', { name: 'Riftbound' });
  const link = page.locator('a[href="/riftbound/tournaments"]');
  const save = page.getByRole('button', { name: 'Save preferences' });

  // Even an invited account needs to opt in before direct entry.
  await page.goto('/riftbound/tournaments');
  await expect(page).toHaveURL('/preferences');
  await openGames(page);
  await expect(toggle).toBeVisible();
  await expect(toggle).not.toBeChecked();
  await expect(link).toHaveCount(0);
  await toggle.click();
  await expect(link).toHaveCount(0);
  await save.click();
  await expect(link).toBeVisible();

  await page.reload();
  await openGames(page);
  await expect(toggle).toBeChecked();
  await expect(page.locator('#game-pokemon-tcg')).toBeChecked();
  await expect(page.locator('#game-pokemon-pocket')).not.toBeChecked();
  await link.click();
  await expect(page.getByRole('heading', { name: 'Riftbound Tournaments' })).toBeVisible();

  // Simulate a changed grant while the user has the beta page open.
  await page.route('**/rest/v1/rpc/has_feature_access', route => route.fulfill({ json: false }));
  await page.clock.fastForward(2_000);
  await page.clock.fastForward(65_000);
  await expect(page).toHaveURL('/preferences');
  await openGames(page);
  await expect(toggle).toHaveCount(0);
  await expect(link).toHaveCount(0);

  await page.unroute('**/rest/v1/rpc/has_feature_access');
  await page.reload();
  await openGames(page);
  await expect(toggle).toBeChecked();
  await toggle.click();
  await save.click();
  await expect(link).toHaveCount(0);
  await page.reload();
  await openGames(page);
  await expect(toggle).not.toBeChecked();
  await expect(page.locator('#game-pokemon-tcg')).toBeChecked();
  await expect(page.locator('#game-pokemon-pocket')).not.toBeChecked();
});

test('a revoked account with only Riftbound saved sees the game picker and cannot use a direct link', async ({ page }) => {
  await signIn(page, 'revoked');
  await expect(page.locator('#game-pokemon-pocket')).toBeVisible();
  await expect(page.locator('#game-riftbound')).toHaveCount(0);
  await expect(page.locator('a[href="/riftbound/tournaments"]')).toHaveCount(0);
  await page.goto('/riftbound/tournaments');
  await expect(page).toHaveURL('/preferences');
  await openGames(page);
  await expect(page.locator('#game-riftbound')).toHaveCount(0);
});
