import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SHOT_DIR = path.resolve(process.cwd(), 'test-results/screenshots');

test.describe('f-l iPhone縦画面 完全オフライン E2E 検証', () => {
  test('外部通信遮断下でランプ開封→装備→売却→タブ切替→リロード復元が正常動作する', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const externalRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // 127.0.0.1 以外の外部通信を完全遮断（オフライン保証）
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith('http://127.0.0.1:') || url.startsWith('data:') || url.startsWith('blob:')) {
        return route.continue();
      }
      externalRequests.push(url);
      return route.abort();
    });

    await page.goto('/');
    await expect(page.getByTestId('game-shell')).toBeVisible();
    await expect(page.getByTestId('rub-lamp-btn')).toBeVisible();

    // 少し戦闘が進むのを待ってメイン画面を撮影
    await page.waitForTimeout(900);

    // 横スクロールが発生していないこと
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

    await page.screenshot({ path: path.join(SHOT_DIR, '01-main.png') });

    // ランプ開封 → 比較モーダル表示
    const powerBefore = await page.getByTestId('player-power').textContent();
    await page.getByTestId('rub-lamp-btn').tap();
    await expect(page.getByTestId('compare-modal')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, '02-compare-modal.png') });

    // 装備ボタン → 総合戦力が上がる
    await page.getByTestId('equip-btn').tap();
    await expect(page.getByTestId('compare-modal')).toBeHidden();
    const powerAfter = await page.getByTestId('player-power').textContent();
    expect(powerAfter).not.toBe(powerBefore);

    // もう一度ランプ開封 → 売却ボタン
    await page.getByTestId('rub-lamp-btn').tap();
    await expect(page.getByTestId('compare-modal')).toBeVisible();
    await page.getByTestId('sell-btn').tap();
    await expect(page.getByTestId('compare-modal')).toBeHidden();

    // ランプ強化モーダル
    await page.getByTestId('lamp-lv-btn').tap();
    await expect(page.getByTestId('lamp-modal')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, '03-lamp-modal.png') });
    await page.locator('[data-action="close-modal"]').tap();
    await expect(page.getByTestId('lamp-modal')).toBeHidden();

    // タブ遷移（能力 / 確率 / 設定）
    await page.getByTestId('nav-stats').tap();
    await expect(page.getByText('基礎ステータス')).toBeVisible();

    await page.getByTestId('nav-rates').tap();
    await expect(page.getByText('排出確率（本家準拠）')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, '04-rates-tab.png') });

    await page.getByTestId('nav-settings').tap();
    await page.getByTestId('manual-save-btn').tap();

    // リロードしてセーブ復元を確認
    await page.reload();
    await expect(page.getByTestId('game-shell')).toBeVisible();
    const powerAfterReload = await page.getByTestId('player-power').textContent();
    expect(powerAfterReload).toBe(powerAfter);

    expect(externalRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
