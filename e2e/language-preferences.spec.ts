import { test, expect } from './fixtures';

test.use({ locale: 'en-US' });

test('translates the Preferences headings, remembers both choices, and returns to System', async ({ page }) => {
  const profile: { app_language: string | null; card_language: string | null } = {
    app_language: null,
    card_language: 'app',
  };
  let finishFrenchSave!: () => void;
  const frenchSave = new Promise<void>(resolve => { finishFrenchSave = resolve; });
  await page.route(url => decodeURIComponent(url.pathname) === '/rest/v1/user data', async route => {
    const request = route.request();
    if (request.method() === 'POST') {
      const update = request.postDataJSON();
      if (update.card_language === 'fr') await frenchSave;
      Object.assign(profile, update);
    }
    const id = new URL(request.url()).searchParams.get('id')?.replace(/^eq\./, '')
      ?? request.postDataJSON()?.id;
    const row = { id, live_screen_name: 'test', preferred_games: ['pokemon-tcg'], ...profile };
    const single = request.headers().accept?.includes('application/vnd.pgrst.object+json');
    await route.fulfill({ json: single ? row : [row] });
  });

  await page.goto('/preferences');
  await expect(page.getByRole('heading', { name: 'Preferences', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
  await expect(page.locator('#app-language')).toHaveText('System');
  await expect(page.locator('#card-language')).toHaveText('System');

  await expect(page.getByText('Thanks to dillonzer and CardCorpus for the card scans.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'CardCorpus' })).toHaveAttribute('href', 'https://github.com/cardcorpus/pokemon-card-dataset');
  await page.locator('#card-language').click();
  await expect(page.getByRole('option', { name: 'Match app language' })).toHaveCount(0);
  await expect(page.getByRole('option', { name: '繁體中文' })).toBeVisible();
  await page.getByRole('option', { name: 'Français' }).click();
  const cardLanguage = page.locator('#card-language');
  try {
    await expect(cardLanguage).toHaveText('Français');
    await expect(cardLanguage).toBeEnabled();
    await expect(cardLanguage).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('#app-language')).toBeEnabled();
    expect(profile.card_language).toBe('app');
  } finally {
    finishFrenchSave();
  }
  await expect(cardLanguage).toHaveAttribute('aria-busy', 'false');

  let finishJapaneseLoad!: () => void;
  const japaneseLoad = new Promise<void>(resolve => { finishJapaneseLoad = resolve; });
  await page.route('**/_gt/ja.json', async route => {
    await japaneseLoad;
    await route.continue();
  }, { times: 1 });

  await page.locator('#app-language').click();
  const loadRequested = page.waitForRequest('**/_gt/ja.json');
  try {
    await page.getByRole('option', { name: '日本語' }).click();
    await loadRequested;
    await expect(page.locator('#card-language')).toHaveText('Français');
    await expect(page.getByRole('tab', { name: 'Appearance', exact: true })).toHaveAttribute('aria-selected', 'true');
  } finally {
    finishJapaneseLoad();
  }
  await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'アカウント', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: '外観', exact: true })).toHaveAttribute('aria-selected', 'true');

  await page.reload();
  await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: '外観', exact: true }).click();
  await expect(page.locator('#app-language')).toHaveText('日本語');
  await expect(page.getByRole('link', { name: 'CardCorpus' })).toBeVisible();
  await expect(page.locator('#card-language')).toHaveText('Français');

  let finishFrenchLoad!: () => void;
  const frenchLoad = new Promise<void>(resolve => { finishFrenchLoad = resolve; });
  await page.route('**/_gt/fr.json', async route => {
    await frenchLoad;
    await route.continue();
  }, { times: 1 });
  const frenchRequested = page.waitForRequest('**/_gt/fr.json');
  await page.locator('#app-language').click();
  try {
    await page.getByRole('option', { name: 'Français', exact: true }).click();
    await frenchRequested;
    await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: '外観', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  } finally {
    finishFrenchLoad();
  }
  await expect(page.getByRole('heading', { name: 'Préférences', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Apparence', exact: true })).toHaveAttribute('aria-selected', 'true');

  await page.locator('#app-language').click();
  await page.getByRole('option', { name: 'Système', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Preferences', exact: true })).toBeVisible();
  await expect(page.locator('#app-language')).toHaveText('System');
  await expect(page.locator('#card-language')).toHaveText('Français');
  await page.locator('#card-language').click();
  await page.getByRole('option', { name: 'English', exact: true }).click();
  await expect(page.locator('#card-language')).toHaveText('English');
  await expect(cardLanguage).toHaveAttribute('aria-busy', 'false');
  expect(profile.card_language).toBe('en');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Preferences', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
  await expect(page.locator('#card-language')).toHaveText('English');
  await page.locator('#card-language').click();
  await page.getByRole('option', { name: 'System', exact: true }).click();
  await expect(page.locator('#card-language')).toHaveText('System');
  await expect(cardLanguage).toHaveAttribute('aria-busy', 'false');
  expect(profile.card_language).toBeNull();

  await cardLanguage.click();
  await page.getByRole('option', { name: '日本語' }).click();
  await expect(cardLanguage).toHaveAttribute('aria-busy', 'false');
  expect(profile.card_language).toBe('ja');

  await page.route('**/api/ptcg/cards/search?*', route => route.fulfill({ json: { cards: [{
    id: 'Pitch Black-046', name: 'Drilbur', metadata: { setCode: 'PBL', number: '046' },
    imageUrl: '/english.png', imageUrlHiRes: '/english.png',
  }] } }));
  await page.route('**/card-art?*', route => route.fulfill({
    contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
  }));
  await page.goto('/ptcg/deckbuilder/new');
  for (const refresh of [false, true]) {
    if (refresh) await page.reload();
    await page.locator('#card-search').fill('Drilbur');
    await page.locator('#card-search').press('Enter');
    await expect(page.getByRole('img', { name: 'Drilbur' })).toHaveAttribute(
      'src', '/card-art?lang=ja&set=PBL&number=046&name=Drilbur'
    );
  }
});
