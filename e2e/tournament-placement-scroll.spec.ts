import { test, expect } from './fixtures';

// Phone-sized, with real touch swipes: the placement list sits in a dialog and is longer than its box.
test.use({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });

test('the best placements can be reached by swiping', async ({ page }) => {
  await page.goto('/ptcg/tournaments');
  await page.getByRole('button', { name: 'New Tournament' }).first().tap();
  await page.getByText('Add tournament placement').tap();

  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  await expect(page.getByRole('option', { name: 'No placement' })).toBeInViewport({ ratio: 1 });

  const champion = page.getByRole('option', { name: 'Champion' });
  await expect(champion).not.toBeInViewport();

  const box = (await list.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  await expect(async () => {
    await cdp.send('Input.synthesizeScrollGesture', {
      x: box.x + box.width / 2,
      y: box.y + box.height * 0.7,
      yDistance: -150,
      gestureSourceType: 'touch',
    });
    await expect(champion).toBeInViewport({ ratio: 1, timeout: 500 });
  }).toPass({ timeout: 15000 });

  await champion.tap();
  await expect(page.getByRole('combobox').filter({ hasText: 'Champion' })).toBeVisible();
});
