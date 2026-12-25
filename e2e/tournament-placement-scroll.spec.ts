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

  // Input.synthesizeScrollGesture sends no touchmove on Linux, so move the finger step by step.
  const cdp = await page.context().newCDPSession(page);
  await expect(async () => {
    const box = (await list.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height * 0.7;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let moved = 15; moved <= 150; moved += 15) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - moved }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(champion).toBeInViewport({ ratio: 1, timeout: 500 });
  }).toPass({ timeout: 15000 });

  await champion.tap();
  await expect(page.getByRole('combobox').filter({ hasText: 'Champion' })).toBeVisible();
});
