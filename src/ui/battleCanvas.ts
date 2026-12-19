import {
  ASSET_MANIFEST,
  getCompanionAssetId,
  getEnemyAssetId,
  getHeroAssetId,
  getLoadedAssetImage,
} from '../assets/manifest';
import { WAVES_PER_STAGE } from '../core/combat';
import { formatNumber } from '../core/engine';
import { calcPlayerStats } from '../core/equipment';
import { getJobDefinition } from '../core/jobs';
import type { GameState } from '../core/types';
import { COMPANION_MAP } from '../data/companions';

// 遅延追従ダメージトレイルバー用の滑らか補間状態（描画専用・コアロジック非依存）
let playerHpTrail = -1;
let enemyHpTrail = -1;
let lastEnemyRefName = '';

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
): void {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetRatio = targetW / Math.max(1, targetH);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) * 0.6;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function renderBattleCanvas(
  canvas: HTMLCanvasElement,
  state: GameState,
  elapsedSec: number,
): void {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(260, Math.round(rect.width));
  const height = Math.max(170, Math.round(rect.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  const combat = state.combat;
  const stats = calcPlayerStats(state);
  const job = getJobDefinition(state.jobId);
  const groundY = height - 42;

  // 遅延HPトレイルバー補間更新
  const pRatio = stats.maxHp > 0 ? Math.max(0, Math.min(1, combat.playerHp / stats.maxHp)) : 0;
  const eRatio =
    combat.enemy.maxHp > 0 ? Math.max(0, Math.min(1, combat.enemy.hp / combat.enemy.maxHp)) : 0;
  if (playerHpTrail < 0 || pRatio > playerHpTrail) {
    playerHpTrail = pRatio;
  } else {
    playerHpTrail += (pRatio - playerHpTrail) * 0.12;
  }
  if (enemyHpTrail < 0 || lastEnemyRefName !== combat.enemy.name || eRatio > enemyHpTrail) {
    enemyHpTrail = eRatio;
    lastEnemyRefName = combat.enemy.name;
  } else {
    enemyHpTrail += (eRatio - enemyHpTrail) * 0.14;
  }

  // 1. 背景アート（bg_forest.webp / bg_boss.webp、未ロード時はフォールバック）
  const bgId = combat.enemy.isBoss ? 'bg_boss' : 'bg_forest';
  const bgImg = getLoadedAssetImage(bgId);
  if (bgImg) {
    drawCoverImage(ctx, bgImg, width, height);
    // 上下ビネット＆足元HPバーの視認性確保用ダーク帯
    const topVignette = ctx.createLinearGradient(0, 0, 0, 42);
    topVignette.addColorStop(0, 'rgba(18, 10, 28, 0.55)');
    topVignette.addColorStop(1, 'rgba(18, 10, 28, 0)');
    ctx.fillStyle = topVignette;
    ctx.fillRect(0, 0, width, 42);

    const footShade = ctx.createLinearGradient(0, groundY - 6, 0, height);
    footShade.addColorStop(0, 'rgba(16, 10, 24, 0)');
    footShade.addColorStop(0.32, 'rgba(18, 12, 26, 0.72)');
    footShade.addColorStop(1, 'rgba(15, 10, 22, 0.94)');
    ctx.fillStyle = footShade;
    ctx.fillRect(0, groundY - 6, width, height - groundY + 6);
  } else {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, combat.enemy.isBoss ? '#2c0e21' : '#38bdf8');
    skyGrad.addColorStop(1, combat.enemy.isBoss ? '#4c1d2e' : '#86efac');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, groundY, width, height - groundY);
  }

  // 浮遊する光の胞子パーティクル（森の魔法感）
  for (let i = 0; i < 10; i++) {
    const fx = ((elapsedSec * (11 + (i % 4) * 4) + i * 47) % (width + 20)) - 10;
    const fy = 42 + ((i * 29) % Math.max(20, groundY - 56)) + Math.sin(elapsedSec * 2 + i) * 6;
    const alpha = 0.28 + 0.38 * Math.abs(Math.sin(elapsedSec * 2.4 + i));
    ctx.fillStyle = combat.enemy.isBoss
      ? `rgba(251, 146, 60, ${alpha.toFixed(2)})`
      : `rgba(254, 249, 195, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, i % 3 === 0 ? 2.4 : 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // ボス戦警告フレーム
  if (combat.enemy.isBoss) {
    const pulse = 0.24 + 0.16 * Math.sin(elapsedSec * 7);
    ctx.strokeStyle = `rgba(249, 115, 22, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, width - 5, height - 5);
  }

  // ウェーブ進行ドット（上部中央・金縁カプセル内）
  const dotY = 17;
  const dotSpacing = 13;
  const totalDots = WAVES_PER_STAGE + 1;
  const capsuleW = totalDots * dotSpacing + 14;
  ctx.fillStyle = 'rgba(24, 15, 36, 0.72)';
  drawRoundedRect(ctx, width / 2 - capsuleW / 2, 8, capsuleW, 18, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 201, 107, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const startDotX = width / 2 - ((totalDots - 1) * dotSpacing) / 2;
  for (let i = 0; i < totalDots; i++) {
    const isBossDot = i === WAVES_PER_STAGE;
    const isCurrent = isBossDot
      ? combat.isBossFight
      : !combat.isBossFight && combat.wave === i + 1;
    const isCleared = !isBossDot && (combat.isBossFight || combat.wave > i + 1);
    ctx.beginPath();
    ctx.arc(startDotX + i * dotSpacing, dotY, isBossDot ? 4.3 : 3.0, 0, Math.PI * 2);
    ctx.fillStyle = isCurrent
      ? isBossDot
        ? '#f97316'
        : '#fde047'
      : isCleared
        ? '#4ade80'
        : 'rgba(203, 213, 225, 0.35)';
    ctx.fill();
  }

  // 2. スクワッシュ＆ストレッチ（呼吸）＋攻撃踏み込み・被弾ノックバック計算
  const breath = Math.sin(elapsedSec * 5.2);
  const playerAtkRatio = combat.lastPlayerAttackFlash / 0.18;
  const enemyAtkRatio = combat.lastEnemyAttackFlash / 0.18;

  const playerLunge = playerAtkRatio > 0 ? Math.sin(playerAtkRatio * Math.PI) * 20 : 0;
  const playerKnock = enemyAtkRatio > 0 ? -Math.sin(enemyAtkRatio * Math.PI) * 8 : 0;
  const px = width * 0.3 + playerLunge + playerKnock;
  const footY = groundY + 4;

  const enemyLunge = enemyAtkRatio > 0 ? -Math.sin(enemyAtkRatio * Math.PI) * 20 : 0;
  const enemyKnock = playerAtkRatio > 0 ? Math.sin(playerAtkRatio * Math.PI) * 9 : 0;
  const ex = width * 0.74 + enemyLunge + enemyKnock;

  // 編成中仲間5体（専用チビスプライト描画・接地影・待機ボブ・攻撃ダッシュ）
  const palSlots: readonly [number, number][] = [
    [-54, -2],
    [-82, -10],
    [-42, -32],
    [-74, -36],
    [-98, -24],
  ];
  for (let i = 0; i < 5; i++) {
    const cid = state.companions.equippedIds[i];
    if (!cid) continue;
    const cdef = COMPANION_MAP[cid];
    if (!cdef) continue;
    const [ox, oy] = palSlots[i]!;
    const flashRatio = (combat.companionFlashes[i] ?? 0) / 0.22;
    const lunge = flashRatio > 0 ? Math.sin(flashRatio * Math.PI) * 14 : 0;
    const bob = Math.sin(elapsedSec * 6.0 + i * 1.4) * 2.4;
    const cx = Math.max(24, px + ox + lunge);
    const cyFoot = Math.max(66, footY + oy);

    // 仲間接地影
    ctx.fillStyle = 'rgba(12, 8, 20, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, cyFoot, 15, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const palAssetId = getCompanionAssetId(cid);
    const palImg = getLoadedAssetImage(palAssetId);
    const palSize = 38;
    const palScaleX = 1 + (flashRatio > 0 ? 0.1 : Math.sin(elapsedSec * 6 + i) * 0.03);
    const palScaleY = 1 - (flashRatio > 0 ? 0.06 : Math.sin(elapsedSec * 6 + i) * 0.03);
    const palTilt = flashRatio > 0 ? 0.16 * Math.sin(flashRatio * Math.PI) : 0;

    ctx.save();
    ctx.translate(cx, cyFoot + bob);
    ctx.rotate(palTilt);
    ctx.scale(palScaleX, palScaleY);
    if (palImg) {
      const aspect = palImg.naturalWidth / Math.max(1, palImg.naturalHeight);
      const drawH = palSize;
      const drawW = drawH * aspect;
      ctx.drawImage(palImg, -drawW / 2, -drawH + 2, drawW, drawH);
    } else {
      ctx.fillStyle = ASSET_MANIFEST[palAssetId].accentColor;
      ctx.beginPath();
      ctx.arc(0, -14, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5c96b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();

    if (flashRatio > 0) {
      const p = 1 - flashRatio;
      const bx = cx + 14 + (ex - cx - 26) * p;
      const by = cyFoot - 18 + (footY - 38 - (cyFoot - 18)) * p - Math.sin(p * Math.PI) * 16;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(bx, by, 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // 接地影
  ctx.fillStyle = 'rgba(12, 8, 20, 0.45)';
  ctx.beginPath();
  ctx.ellipse(px, footY, 27, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ex, footY, combat.enemy.isBoss ? 42 : 28, combat.enemy.isBoss ? 9 : 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // バフオーラ
  if (combat.atkBuffTimer > 0 || combat.aspdBuffTimer > 0) {
    ctx.save();
    ctx.strokeStyle =
      combat.atkBuffTimer > 0 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(px, footY - 2, 32 + Math.sin(elapsedSec * 9) * 4, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ボス足元マグマオーラ
  if (combat.enemy.isBoss) {
    const auraR = 44 + Math.sin(elapsedSec * 6) * 4;
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(ex, footY, auraR, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. 主人公チビキノコスプライト描画（スクワッシュ＆ストレッチ＋前傾＋被弾フラッシュ）
  const heroAssetId = getHeroAssetId(job.branch);
  const heroImg = getLoadedAssetImage(heroAssetId);
  const heroSize = 78;
  const heroScaleX = 1 + breath * 0.04 + (playerAtkRatio > 0 ? 0.08 : 0);
  const heroScaleY = 1 - breath * 0.04 - (playerAtkRatio > 0 ? 0.04 : 0);
  const heroTilt =
    playerAtkRatio > 0 ? 0.14 * Math.sin(playerAtkRatio * Math.PI) : enemyAtkRatio > 0 ? -0.14 : 0;

  ctx.save();
  ctx.translate(px, footY);
  ctx.rotate(heroTilt);
  ctx.scale(heroScaleX, heroScaleY);
  if (heroImg) {
    const aspect = heroImg.naturalWidth / Math.max(1, heroImg.naturalHeight);
    const drawH = heroSize;
    const drawW = drawH * aspect;
    if (enemyAtkRatio > 0.35) {
      ctx.filter = 'brightness(1.85)';
    }
    ctx.drawImage(heroImg, -drawW / 2, -drawH + 4, drawW, drawH);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = ASSET_MANIFEST[heroAssetId].accentColor;
    ctx.beginPath();
    ctx.arc(0, -28, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(job.icon, 0, -27);
  }
  ctx.restore();

  // 4. 敵・ボススプライト描画
  const enemyAssetId = getEnemyAssetId(combat.enemy.isBoss, combat.stage);
  const enemyImg = getLoadedAssetImage(enemyAssetId);
  const enemySize = combat.enemy.isBoss ? 104 : 74;
  const enemyScaleX = 1 - breath * 0.04 + (enemyAtkRatio > 0 ? 0.07 : 0);
  const enemyScaleY = 1 + breath * 0.04 - (enemyAtkRatio > 0 ? 0.04 : 0);
  const enemyTilt =
    enemyAtkRatio > 0 ? -0.14 * Math.sin(enemyAtkRatio * Math.PI) : playerAtkRatio > 0 ? 0.12 : 0;

  ctx.save();
  ctx.translate(ex, footY);
  ctx.rotate(enemyTilt);
  ctx.scale(enemyScaleX, enemyScaleY);
  if (enemyImg) {
    const aspect = enemyImg.naturalWidth / Math.max(1, enemyImg.naturalHeight);
    const drawH = enemySize;
    const drawW = drawH * aspect;
    if (playerAtkRatio > 0.38) {
      ctx.filter = 'brightness(1.9)';
    }
    ctx.drawImage(enemyImg, -drawW / 2, -drawH + 4, drawW, drawH);
    ctx.filter = 'none';
  } else {
    const r = combat.enemy.isBoss ? 34 : 24;
    ctx.fillStyle = ASSET_MANIFEST[enemyAssetId].accentColor;
    ctx.beginPath();
    ctx.arc(0, -r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = combat.enemy.isBoss ? '30px sans-serif' : '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ASSET_MANIFEST[enemyAssetId].fallbackGlyph, 0, -r);
  }
  ctx.restore();

  const eyCenter = footY - enemySize * 0.5;
  const pyCenter = footY - heroSize * 0.5;

  // 5. ジョブ別攻撃エフェクト ＆ ヒットスパーク
  if (playerAtkRatio > 0) {
    const progress = 1 - playerAtkRatio;
    ctx.save();
    if (job.branch === 'archer') {
      const ax = px + 22 + (ex - px - 30) * progress;
      const ay = pyCenter - 4;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ax - 28, ay);
      ctx.lineTo(ax + 8, ay);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ax + 13, ay);
      ctx.lineTo(ax + 4, ay - 5);
      ctx.lineTo(ax + 4, ay + 5);
      ctx.closePath();
      ctx.fill();
    } else if (job.branch === 'mage') {
      const ox = px + 22 + (ex - px - 28) * progress;
      const oy = pyCenter - 8 - Math.sin(progress * Math.PI) * 18;
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(ox, oy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ox, oy, 12, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = job.branch === 'warrior' ? '#7dd3fc' : '#fef08a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(ex - 12, eyCenter, 30, -Math.PI * 0.65, Math.PI * 0.48);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + progress * 1.6;
      const dist = 10 + progress * 28;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#ffffff';
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.beginPath();
      ctx.arc(ex + Math.cos(angle) * dist, eyCenter + Math.sin(angle) * dist, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // アクティブスキルVFX
  if (combat.activeSkillVfx) {
    const vfx = combat.activeSkillVfx;
    const p = 1 - Math.max(0, Math.min(1, vfx.ttl / vfx.maxTtl));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p * 0.82);
    if (vfx.effectKind === 'thunder') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 9 * (1 - p * 0.45);
      ctx.beginPath();
      ctx.moveTo(ex, 0);
      ctx.lineTo(ex - 9, eyCenter * 0.45);
      ctx.lineTo(ex + 7, eyCenter * 0.72);
      ctx.lineTo(ex, eyCenter);
      ctx.stroke();
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    } else if (vfx.effectKind === 'meteor') {
      const mx = ex - 65 * (1 - p);
      const my = 12 + (eyCenter - 12) * p;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(mx, my, 14 + p * 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (vfx.effectKind === 'heal') {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, pyCenter, 20 + p * 28, 0, Math.PI * 2);
      ctx.stroke();
    } else if (vfx.effectKind === 'atk_buff' || vfx.effectKind === 'aspd_buff') {
      ctx.strokeStyle = vfx.effectKind === 'atk_buff' ? '#f97316' : '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, pyCenter, 20 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
    } else if (vfx.effectKind === 'freeze_stun') {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ex, eyCenter, 16 + p * 36, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ex, eyCenter, 14 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (combat.lastBurstFlash > 0) {
    const bp = 1 - combat.lastBurstFlash / 0.3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - bp);
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(ex, eyCenter, 16 + bp * 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (combat.enemy.stunTimer > 0) {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 3;
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('STUN!', ex + 34, eyCenter - 26);
    ctx.fillText('STUN!', ex + 34, eyCenter - 26);
  }

  // 6. 金縁ツヤ付きRPG HPゲージ ＋ 白い遅延追従ダメージトレイルバー
  const drawRpgHpBar = (
    cx: number,
    barW: number,
    ratio: number,
    trailRatio: number,
    topColor: string,
    botColor: string,
    label: string,
  ) => {
    const barY = groundY + 10;
    const barH = 12;
    const x = cx - barW / 2;

    // 外枠ベース
    ctx.fillStyle = 'rgba(18, 10, 28, 0.92)';
    drawRoundedRect(ctx, x, barY, barW, barH, 6);
    ctx.fill();

    // 遅延ダメージトレイル（白〜薄ピンク）
    const trailW = Math.max(0, (barW - 4) * Math.max(ratio, trailRatio));
    if (trailW > 1) {
      ctx.fillStyle = 'rgba(255, 241, 242, 0.88)';
      drawRoundedRect(ctx, x + 2, barY + 2, trailW, barH - 4, 4);
      ctx.fill();
    }

    // 実HPバー（ツヤ付き縦グラデーション）
    const fillW = Math.max(0, (barW - 4) * ratio);
    if (fillW > 1) {
      const grad = ctx.createLinearGradient(0, barY + 2, 0, barY + barH - 2);
      grad.addColorStop(0, topColor);
      grad.addColorStop(1, botColor);
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, x + 2, barY + 2, fillW, barH - 4, 4);
      ctx.fill();
      // 上部ハイライト光沢
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      drawRoundedRect(ctx, x + 3, barY + 2.5, Math.max(0, fillW - 2), 3, 2);
      ctx.fill();
    }

    // 金縁ストローク
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, x, barY, barW, barH, 6);
    ctx.stroke();

    // ラベル（アウトライン影付き）
    ctx.font = '800 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.strokeStyle = 'rgba(15, 8, 24, 0.95)';
    ctx.lineWidth = 2.6;
    ctx.strokeText(label, cx, barY + 14);
    ctx.fillStyle = '#fef9c3';
    ctx.fillText(label, cx, barY + 14);
  };

  drawRpgHpBar(
    width * 0.28,
    126,
    pRatio,
    playerHpTrail,
    '#4ade80',
    '#15803d',
    `${job.name} ${formatNumber(combat.playerHp)}`,
  );
  drawRpgHpBar(
    width * 0.73,
    134,
    eRatio,
    enemyHpTrail,
    combat.enemy.isBoss ? '#fb923c' : '#f87171',
    combat.enemy.isBoss ? '#b91c1c' : '#991b1b',
    combat.enemy.name,
  );

  // 7. 飛び出しポップイン付きダメージポップアップ（太字アウトライン・HPバーと完全分離）
  for (const ev of combat.damageEvents) {
    const progress = 1 - Math.max(0, Math.min(1, ev.ttl / 0.85));
    const baseTx = ev.target === 'enemy' ? width * 0.73 : width * 0.3;
    const tx = baseTx + ev.offsetX * 30;
    const startY = footY - (ev.target === 'enemy' ? enemySize : heroSize) - 6;
    const ty = Math.max(30, startY - Math.pow(progress, 0.72) * 34);

    // 初期0.18秒で 1.38 → 1.0 へ弾むポップインスケール
    const popScale = progress < 0.18 ? 1.38 - (progress / 0.18) * 0.38 : 1.0;
    const alpha = progress > 0.65 ? Math.max(0, 1 - (progress - 0.65) / 0.35) : 1.0;

    let text = formatNumber(ev.amount);
    let color = '#ffffff';
    let fontSize = 13;

    if (ev.kind === 'skill_crit') {
      text = `技能会心 ${text}!`;
      color = '#f0abfc';
      fontSize = 15;
    } else if (ev.kind === 'skill') {
      text = `技能 ${text}`;
      color = '#d8b4fe';
      fontSize = 14;
    } else if (ev.kind === 'pal_crit') {
      text = `仲間会心 ${text}!`;
      color = '#d9f99d';
      fontSize = 13;
    } else if (ev.kind === 'pal') {
      text = `${text}`;
      color = '#86efac';
      fontSize = 12;
    } else if (ev.kind === 'burst') {
      text = `魔力弾 ${text}!`;
      color = '#e879f9';
      fontSize = 15;
    } else if (ev.kind === 'crit') {
      text = `会心 ${text}!`;
      color = '#fde047';
      fontSize = 15;
    } else if (ev.kind === 'combo') {
      text = `連撃 ${text}`;
      color = '#7dd3fc';
      fontSize = 14;
    } else if (ev.kind === 'counter') {
      text = `反撃 ${text}`;
      color = '#fdba74';
      fontSize = 14;
    } else if (ev.kind === 'evade') {
      text = '回避!';
      color = '#a5f3fc';
      fontSize = 13;
    } else if (ev.kind === 'heal') {
      text = `+${text}`;
      color = '#4ade80';
      fontSize = 12;
    } else if (ev.kind === 'stun') {
      text = 'ダウン!';
      color = '#fde047';
      fontSize = 13;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(tx, ty);
    ctx.scale(popScale, popScale);
    ctx.font = `900 ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(20, 8, 28, 0.96)';
    ctx.lineWidth = 3.6;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
