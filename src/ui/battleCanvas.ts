import { ASSET_MANIFEST, getLoadedAssetImage } from '../assets/manifest';
import { calcPlayerStats } from '../core/equipment';
import { formatNumber } from '../core/engine';
import type { GameState } from '../core/types';

export function renderBattleCanvas(
  canvas: HTMLCanvasElement,
  state: GameState,
  elapsedSec: number,
): void {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(240, Math.round(rect.width));
  const height = Math.max(140, Math.round(rect.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  // 背景（夜空＋草原のシンプルグラデーション）
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#0f172a');
  skyGrad.addColorStop(0.68, '#1e293b');
  skyGrad.addColorStop(1, '#14532d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 地面ライン
  const groundY = height - 42;
  ctx.fillStyle = '#166534';
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, groundY, width, 3);

  const combat = state.combat;
  const stats = calcPlayerStats(state);
  const bob = Math.sin(elapsedSec * 5) * 3;

  // 自キャラ位置（攻撃時は少し前に踏み込む）
  const playerLunge = combat.lastPlayerAttackFlash > 0 ? 16 : 0;
  const px = width * 0.27 + playerLunge;
  const py = groundY - 26 + bob;

  // 敵位置
  const enemyLunge = combat.lastEnemyAttackFlash > 0 ? -16 : 0;
  const ex = width * 0.73 + enemyLunge;
  const ey = groundY - (combat.enemy.isBoss ? 34 : 26) - bob * 0.8;

  // 影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(px, groundY + 4, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ex, groundY + 4, combat.enemy.isBoss ? 34 : 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 自キャラ描画（画像あれば画像、なければシンプル図形＋絵文字）
  const heroImg = getLoadedAssetImage('hero_idle');
  if (heroImg) {
    ctx.drawImage(heroImg, px - 28, py - 28, 56, 56);
  } else {
    ctx.fillStyle = combat.lastEnemyAttackFlash > 0 ? '#fca5a5' : ASSET_MANIFEST.hero_idle.accentColor;
    ctx.beginPath();
    ctx.arc(px, py, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ASSET_MANIFEST.hero_idle.fallbackGlyph, px, py + 1);
  }

  // 敵キャラ描画
  const enemyAssetId = combat.enemy.isBoss ? 'enemy_boss' : 'enemy_mob';
  const enemyImg = getLoadedAssetImage(enemyAssetId);
  const enemyRadius = combat.enemy.isBoss ? 32 : 24;
  if (enemyImg) {
    ctx.drawImage(enemyImg, ex - enemyRadius, ey - enemyRadius, enemyRadius * 2, enemyRadius * 2);
  } else {
    ctx.fillStyle =
      combat.lastPlayerAttackFlash > 0
        ? '#fef08a'
        : combat.enemy.isBoss
          ? '#b91c1c'
          : '#be123c';
    ctx.beginPath();
    ctx.arc(ex, ey, enemyRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = combat.enemy.isBoss ? '#facc15' : '#fda4af';
    ctx.lineWidth = combat.enemy.isBoss ? 3 : 2;
    ctx.stroke();

    ctx.font = combat.enemy.isBoss ? '30px sans-serif' : '23px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ASSET_MANIFEST[enemyAssetId].fallbackGlyph, ex, ey + 1);
  }

  // スタン表示
  if (combat.enemy.stunTimer > 0) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡STUN', ex, ey - enemyRadius - 18);
  }

  // HPバー描画ヘルパー
  const drawHpBar = (
    cx: number,
    y: number,
    barW: number,
    hp: number,
    maxHp: number,
    color: string,
    label: string,
  ) => {
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(cx - barW / 2, y, barW, 10);
    ctx.fillStyle = color;
    ctx.fillRect(cx - barW / 2 + 1, y + 1, (barW - 2) * ratio, 8);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - barW / 2, y, barW, 10);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, cx, y - 2);
  };

  drawHpBar(
    px,
    py - 40,
    92,
    combat.playerHp,
    stats.maxHp,
    '#22c55e',
    `HP ${formatNumber(combat.playerHp)}`,
  );
  drawHpBar(
    ex,
    ey - enemyRadius - 14,
    combat.enemy.isBoss ? 120 : 96,
    combat.enemy.hp,
    combat.enemy.maxHp,
    combat.enemy.isBoss ? '#f59e0b' : '#ef4444',
    combat.enemy.name,
  );

  // ダメージポップアップ
  for (const ev of combat.damageEvents) {
    const progress = 1 - Math.max(0, Math.min(1, ev.ttl / 0.85));
    const tx = ev.target === 'enemy' ? ex : px;
    const ty = (ev.target === 'enemy' ? ey : py) - 24 - progress * 34;

    ctx.globalAlpha = Math.max(0, 1 - progress * 0.9);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let text = formatNumber(ev.amount);
    let color = '#ffffff';
    let font = 'bold 13px sans-serif';

    if (ev.kind === 'crit') {
      text = `会心 ${text}!`;
      color = '#facc15';
      font = 'bold 15px sans-serif';
    } else if (ev.kind === 'combo') {
      text = `連撃 ${text}`;
      color = '#38bdf8';
      font = 'bold 14px sans-serif';
    } else if (ev.kind === 'counter') {
      text = `反撃 ${text}`;
      color = '#fb923c';
      font = 'bold 14px sans-serif';
    } else if (ev.kind === 'evade') {
      text = '回避!';
      color = '#a5f3fc';
      font = 'bold 13px sans-serif';
    } else if (ev.kind === 'heal') {
      text = `+${text}`;
      color = '#4ade80';
      font = 'bold 12px sans-serif';
    } else if (ev.kind === 'stun') {
      text = 'ダウン!';
      color = '#fde047';
      font = 'bold 13px sans-serif';
    }

    ctx.font = font;
    ctx.fillStyle = '#020617';
    ctx.fillText(text, tx + 1, ty + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, tx, ty);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
