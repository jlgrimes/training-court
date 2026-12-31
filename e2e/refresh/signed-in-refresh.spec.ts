import { expect, test, type Locator, type Page } from '@playwright/test';

async function signIn(page: Page, role: 'regular' | 'admin') {
  await page.goto('/login');
  await page.locator('#email').fill(`${role}@example.test`);
  await page.locator('#password').fill('local-test-password');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('/home');
}

async function showHomeRows(page: Page) {
  await expect(page.getByRole('link', { name: /Refresh League Cup/ })).toBeVisible();
  const logDay = page.getByRole('button', { name: /1 total/ });
  if (await logDay.getAttribute('aria-expanded') === 'false') await logDay.click();
  return [
    page.getByRole('link', { name: /Win vs Charizard/ }),
    page.getByRole('link', { name: /Refresh League Cup/ }),
  ];
}

const pages = [
  {
    role: 'regular',
    path: '/home',
    heading: 'PTCGログ',
    rows: showHomeRows,
  },
  {
    role: 'admin',
    path: '/admin',
    heading: '管理者さん、ようこそ！',
    rows: async (page: Page) => [page.getByText('Feedback survives refresh', { exact: true })],
  },
] as const;

async function checkRefresh(page: Page, path: string, heading: string, rows: (page: Page) => Promise<Locator[]>) {
  let releaseTranslations!: () => void;
  const translationsAllowed = new Promise<void>((resolve) => { releaseTranslations = resolve; });
  const translationRequested = page.waitForRequest('**/_gt/ja.json');
  const translationResponse = page.waitForResponse('**/_gt/ja.json');
  await page.route('**/_gt/ja.json', async (route) => {
    await translationsAllowed;
    await route.continue();
  });

  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await translationRequested;
    const visibleRows = await rows(page);
    for (const row of visibleRows) await expect(row).toBeVisible();
    const originalNodes = await Promise.all(visibleRows.map((row) => row.elementHandle()));
    releaseTranslations();
    expect((await translationResponse).ok()).toBe(true);
    await expect(page.getByText(heading, { exact: true })).toBeVisible();
    for (const row of visibleRows) await expect(row).toBeVisible();
    for (const node of originalNodes) {
      expect(await node?.evaluate((element) => element.isConnected)).toBe(true);
    }
    await expect(page).toHaveURL(path);
  } finally {
    releaseTranslations();
  }
}

for (const { role, path, heading, rows } of pages) {
  test(`${role} can refresh ${path} while system translations load`, async ({ page }) => {
    await signIn(page, role);
    if (path !== '/home') await page.goto(path);
    for (const row of await rows(page)) await expect(row).toBeVisible();
    await expect(page.getByText(heading, { exact: true })).toBeVisible();
    await checkRefresh(page, path, heading, rows);
  });
}

test.describe('saved app language', () => {
  test.use({ locale: 'en-US' });

  for (const { role, path, heading, rows } of pages) {
    test(`${role} can change language and refresh ${path} with data visible`, async ({ page }) => {
      await signIn(page, role);
      await page.goto('/preferences');
      await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
      await page.locator('#app-language').click();
      await page.getByRole('option', { name: '日本語', exact: true }).click();
      await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
      await expect(page.locator('#app-language')).toHaveText('日本語');

      await page.goto(path);
      for (const row of await rows(page)) await expect(row).toBeVisible();
      await expect(page.getByText(heading, { exact: true })).toBeVisible();
      await checkRefresh(page, path, heading, rows);
    });
  }
});

test('a denied profile and a failed history read recover independently', async ({ page }) => {
  await page.route('**/_gt/*.json', route => route.fulfill({ status: 404 }));
  let denied = true;
  let logsFailed = true;
  let logReads = 0;
  await page.route('**/rest/v1/user%20data?*', route => denied
    ? route.fulfill({ status: 403, json: { message: 'Denied' } }) : route.continue());
  await page.route('**/rest/v1/logs?*', route => {
    logReads++;
    return logsFailed ? route.fulfill({ status: 503, json: { message: 'Unavailable' } }) : route.continue();
  });
  await signIn(page, 'regular');
  await expect(page.getByText(/couldn't load your profile/)).toBeVisible();
  expect(logReads).toBe(0);
  denied = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: /Refresh League Cup/ })).toBeVisible();
  await expect(page.getByText(/couldn't load your match history/)).toBeVisible();
  logsFailed = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  for (const row of await showHomeRows(page)) await expect(row).toBeVisible();
});

test('a slow deck lookup leaves logs usable and records separate request timings', async ({ page }, info) => {
  const stages = new Map([
    ['/rest/v1/tournaments', 'events'],
    ['/rest/v1/rpc/get_tournament_decks', 'decks'],
    ['/rest/v1/tournament rounds', 'rounds'],
  ]);
  const timings: Record<string, number> = {};
  page.on('requestfinished', request => {
    const stage = stages.get(decodeURIComponent(new URL(request.url()).pathname));
    if (!stage || request.method() === 'OPTIONS') return;
    timings[stage] = Math.round(request.timing().responseEnd);
  });

  let release!: () => void;
  const allowed = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/rpc/get_tournament_decks*', async route => {
    await allowed;
    await route.continue();
  });
  try {
    await signIn(page, 'regular');
    await expect(page.getByRole('button', { name: /1 total/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Refresh League Cup/ })).toHaveCount(0);
  } finally {
    release();
  }
  for (const row of await showHomeRows(page)) await expect(row).toBeVisible();
  await expect.poll(() => Object.keys(timings).length).toBe(3);
  await info.attach('Fixture request durations in ms (deck response held)', {
    body: JSON.stringify(timings),
    contentType: 'application/json',
  });
});
