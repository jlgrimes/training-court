import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

import { importDeckKey } from '../../packages/core/src/battle-log/import-deck';

// Two player names and a winner are all the review dialog needs. The decks come from the saved lock.
const log = readFileSync('__tests__/battle-logs/fixtures/sudden-death.txt', 'utf8')
  .replaceAll('PlayerA', 'Refresh Player');
const userId = '9bc05cc0-5f6b-497c-96a9-ad9958661422'; // The regular account in supabase.cjs.

test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } });

async function review(page: Page, archetype: string) {
  await page.context().addCookies([{
    name: importDeckKey(userId),
    value: encodeURIComponent(JSON.stringify({ archetype, decklistId: null })),
    url: page.url(),
  }]);
  await page.goto('/ptcg/logs');
  const box = page.getByPlaceholder('Paste PTCGL log here');
  await expect(box).toBeEnabled();
  await box.evaluate((element, text) => {
    const data = new DataTransfer();
    data.setData('Text', text);
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, log);
  return page.getByRole('dialog').getByRole('combobox');
}

test('a long Pokémon name keeps its picture and its full name on a phone', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#email').fill('regular@example.test');
  await page.locator('#password').fill('local-test-password');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/home');

  for (const [archetype, names] of [
    ['kangaskhan-mega,clefairy', ['mega-kangaskhan', 'clefairy']],
    ['urshifu-rapid-strike,ogerpon-wellspring', ['urshifu-rapid-strike', 'ogerpon-wellspring']],
  ] as const) {
    const pickers = await review(page, archetype);
    for (const name of names) {
      const picker = pickers.filter({ hasText: name });
      await expect(picker).toBeVisible();
      const seen = await picker.evaluate((button) => {
        const label = button.querySelector('span')!;
        const picture = button.querySelector('img, [role=img]')!.getBoundingClientRect();
        return {
          picture: Math.round(picture.width),
          cutOff: label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > button.getBoundingClientRect().height,
          insideDialog: button.getBoundingClientRect().right <= window.innerWidth,
        };
      });
      expect(seen, name).toEqual({ picture: 40, cutOff: false, insideDialog: true });
    }
  }
});
