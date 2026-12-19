import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SHOT_DIR = path.resolve(process.cwd(), 'test-results/screenshots');

test.describe('f-l iPhone縦画面 完全オフライン E2E 検証（全7画面）', () => {
  test('外部通信遮断下でメイン・技能詳細・試練・遺物・研究・バックアップ復元・比較モーダルが正常動作する', async ({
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

    // 127.0.0.1 以外の外部通信を完全遮断（完全オフライン保証）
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
    await expect(page.getByTestId('active-skill-bar')).toBeVisible();
    await expect(page.getByTestId('mission-bar')).toBeVisible();

    // オフラインWebPアート（ヒーローアバター・魔法のランプ）の読み込み完了を検証
    const heroImg = page.getByTestId('hero-avatar-img');
    const lampImg = page.getByTestId('lamp-hero-img');
    await expect(heroImg).toBeVisible();
    await expect(lampImg).toBeVisible();
    await expect.poll(async () => heroImg.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await expect.poll(async () => lampImg.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);

    await page.waitForTimeout(900);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

    // 1. メイン画面
    await page.screenshot({ path: path.join(SHOT_DIR, '01-main.png') });

    // 2. 技能＆仲間タブ（15連ガチャ → 結果モーダル撮影 → カード詳細モーダル → 仲間4スプライトオフライン検証）
    await page.getByTestId('nav-gacha').tap();
    await expect(page.getByTestId('gacha-panel')).toBeVisible();
    await page.getByTestId('pull-15-btn').tap();
    await expect(page.getByTestId('gacha-result-modal')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, '08-gacha-result.png') });
    await page.getByTestId('gacha-result-ok-btn').tap();
    await expect(page.getByTestId('gacha-result-modal')).toBeHidden();

    // カードタップで詳細インスペクトモーダルが開くことを検証
    await page.getByTestId('coll-sk_slime_bomb').tap();
    await expect(page.getByTestId('collection-detail-modal')).toBeVisible();
    await page.locator('[data-action="close-modal"]').tap();
    await expect(page.getByTestId('collection-detail-modal')).toBeHidden();
    await page.screenshot({ path: path.join(SHOT_DIR, '02-gacha-skills.png') });

    // 仲間サブタブで新規チビスプライト4系統（chick/fox/bear/dragon）のオフライン読込を検証
    await page.getByTestId('subtab-companion').tap();
    for (const id of ['banner-pal-chick', 'banner-pal-fox', 'banner-pal-bear', 'banner-pal-dragon']) {
      const img = page.getByTestId(id);
      await expect(img).toBeVisible();
      await expect.poll(async () => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    }

    // 3. 試練ダンジョンタブ（タブ切替時 scrollTop === 0 を保証）
    await page.getByTestId('nav-dungeons').tap();
    await expect(page.getByTestId('dungeons-panel')).toBeVisible();
    const dungeonScroll = await page.locator('#main-content').evaluate((el) => el.scrollTop);
    expect(dungeonScroll).toBe(0);
    await page.getByTestId('challenge-ancient_vault').tap();
    await expect(page.getByTestId('dungeon-result-modal')).toBeVisible();
    await page.getByTestId('dungeon-result-ok-btn').tap();
    await expect(page.getByTestId('dungeon-result-modal')).toBeHidden();
    await page.screenshot({ path: path.join(SHOT_DIR, '03-dungeons-tab.png') });

    // 4. 育成 → 遺物タブ（遺物解放＆自動装着）
    await page.getByTestId('nav-growth').tap();
    await page.getByTestId('growth-relics-btn').tap();
    await expect(page.getByTestId('relics-panel')).toBeVisible();
    await page.getByTestId('relic-upgrade-rel_demon_mask').tap();
    await page.screenshot({ path: path.join(SHOT_DIR, '04-growth-relics.png') });

    // 5. 育成 → 研究ツリータブ（研究1回実行）
    await page.getByTestId('growth-research-btn').tap();
    await expect(page.getByTestId('research-panel')).toBeVisible();
    await page.getByTestId('research-up-res_atk').tap();
    await page.screenshot({ path: path.join(SHOT_DIR, '05-growth-research.png') });

    // 6. 詳細 → 設定・バックアップタブ（エクスポート＆不正JSON拒否＆正常復元）
    await page.getByTestId('nav-detail').tap();
    await page.getByTestId('detail-settings-btn').tap();
    await expect(page.getByTestId('backup-panel')).toBeVisible();
    await page.getByTestId('export-save-btn').tap();
    const exportedJson = await page.getByTestId('backup-textarea').inputValue();
    expect(exportedJson).toContain('"saveVersion":4');
    await page.screenshot({ path: path.join(SHOT_DIR, '06-settings-backup.png') });

    // 不正JSONは安全拒否されること
    await page.getByTestId('backup-textarea').fill('{invalid');
    await page.getByTestId('import-save-btn').tap();
    await expect(page.locator('.toast')).toContainText('復元失敗');

    // 正常JSONは安全復元されること
    await page.getByTestId('backup-textarea').fill(exportedJson);
    await page.getByTestId('import-save-btn').tap();
    await expect(page.locator('.toast')).toContainText('安全に復元');

    // 7. 装備タブへ戻り、ランプ開封 → 装備比較モーダル
    await page.getByTestId('nav-equip').tap();
    await page.getByTestId('rub-lamp-btn').tap();
    await expect(page.getByTestId('compare-modal')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, '07-compare-modal.png') });
    await page.getByTestId('equip-btn').tap();
    await expect(page.getByTestId('compare-modal')).toBeHidden();

    // リロード復元確認
    const powerBeforeReload = await page.getByTestId('player-power').textContent();
    await page.reload();
    await expect(page.getByTestId('game-shell')).toBeVisible();
    const powerAfterReload = await page.getByTestId('player-power').textContent();
    expect(powerAfterReload).toBe(powerBeforeReload);

    expect(externalRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
