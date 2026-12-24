import { test, expect } from './fixtures';
for (const mode of ['gesture', 'touch', 'wheel'] as const) test.describe(mode, () => {
  test.use({ viewport: { width: 360, height: 640 }, isMobile: mode !== 'wheel', hasTouch: mode !== 'wheel' });
  test('diag', async ({ page }) => {
    await page.goto('/ptcg/tournaments');
    await page.getByRole('button', { name: 'New Tournament' }).first().click();
    await page.getByText('Add tournament placement').click();
    const list = page.getByRole('listbox'); await expect(list).toBeVisible(); await page.waitForTimeout(800);
    const box = (await list.boundingBox())!; const x = box.x + box.width / 2, y = box.y + box.height * 0.7;
    await page.evaluate(() => { (window as any).ev = []; for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'wheel', 'pointercancel', 'scroll']) window.addEventListener(t, (e) => setTimeout(() => (window as any).ev.push(`${t}:${(e.target as Element).getAttribute?.('role')}:${e.defaultPrevented}`)), { capture: true, passive: true }); });
    const cdp = await page.context().newCDPSession(page); const r: any[] = [];
    for (let i = 0; i < 3; i++) {
      if (mode === 'gesture') await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -150, gestureSourceType: 'touch' });
      if (mode === 'wheel') { await page.mouse.move(x, y); await page.mouse.wheel(0, 150); }
      if (mode === 'touch') { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let d = 15; d <= 150; d += 15) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - d }] }); await page.waitForTimeout(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      await page.waitForTimeout(400); r.push(await page.evaluate(() => document.querySelector('[data-radix-select-viewport]')?.scrollTop ?? 'closed'));
    }
    console.log(`DIAG ${mode} ${JSON.stringify(box)} ${r.join()} ${JSON.stringify(await page.evaluate(() => [...new Set((window as any).ev)]))}`);
  });
});
