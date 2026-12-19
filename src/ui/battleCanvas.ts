import { ASSET_MANIFEST, getLoadedAssetImage } from '../assets/manifest';
import { WAVES_PER_STAGE } from '../core/combat';
import { formatNumber } from '../core/engine';
import { calcPlayerStats } from '../core/equipment';
import { getJobDefinition } from '../core/jobs';
import type { GameState } from '../core/types';
import { COMPANION_MAP } from '../data/companions';

export function renderBattleCanvas(
  canvas: HTMLCanvasElement,
  state: GameState,
  elapsedSec: number,
): void {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(240, Math.round(rect.width));
  const height = Math.max(145, Math.round(rect.height));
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

  // 1. 多層背景
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  if (combat.enemy.isBoss) {
    skyGrad.addColorStop(0, '#1e0b18');
    skyGrad.addColorStop(0.65, '#3b1024');
    skyGrad.addColorStop(1, '#1e293b');
  } else {
    skyGrad.addColorStop(0, '#091126');
    skyGrad.addColorStop(0.65, '#172554');
    skyGrad.addColorStop(1, '#1e3a5f');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // きらめく星
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 73 + 19) % Math.max(1, width - 16)) + 8;
    const sy = ((i * 41 + 13) % Math.max(1, Math.floor(groundY * 0.55))) + 10;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(elapsedSec * 1.8 + i * 1.3));
    ctx.fillStyle = `rgba(226, 232, 240, ${twinkle.toFixed(2)})`;
    ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.5, i % 3 === 0 ? 2 : 1.5);
  }

  // 流れる雲
  ctx.fillStyle = combat.enemy.isBoss
    ? 'rgba(248, 113, 113, 0.10)'
    : 'rgba(148, 163, 184, 0.14)';
  for (let i = 0; i < 3; i++) {
    const cx = ((elapsedSec * (9 + i * 3) + i * 150) % (width + 90)) - 45;
    const cy = 32 + i * 17;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34 + i * 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 遠景の山シルエット
  ctx.fillStyle = combat.enemy.isBoss ? '#2a1220' : '#0f2439';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width; x += 36) {
    const peak = 20 + Math.sin(x * 0.045) * 13 + Math.cos(x * 0.09) * 7;
    ctx.lineTo(x, groundY - peak);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // 近景の木シルエット
  ctx.fillStyle = combat.enemy.isBoss ? '#1f101a' : '#102a27';
  for (let x = 14; x < width; x += 48) {
    ctx.beginPath();
    ctx.arc(x, groundY - 7, 13, Math.PI, 0);
    ctx.fill();
  }

  // 地面帯
  const groundGrad = ctx.createLinearGradient(0, groundY, 0, height);
  groundGrad.addColorStop(0, '#166534');
  groundGrad.addColorStop(0.22, '#0f2d1d');
  groundGrad.addColorStop(1, '#081811');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.fillStyle = combat.enemy.isBoss ? '#ef4444' : '#22c55e';
  ctx.fillRect(0, groundY, width, 2);

  if (combat.enemy.isBoss) {
    const pulse = 0.14 + 0.12 * Math.sin(elapsedSec * 7);
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, width - 6, height - 6);
  }

  // ウェーブ進行ドット
  const dotY = 17;
  const dotSpacing = 14;
  const totalDots = WAVES_PER_STAGE + 1;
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
        : '#38bdf8'
      : isCleared
        ? '#4ade80'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.fill();
  }

  const bob = Math.sin(elapsedSec * 5.2) * 2.4;
  const playerAtkRatio = combat.lastPlayerAttackFlash / 0.18;
  const enemyAtkRatio = combat.lastEnemyAttackFlash / 0.18;

  const playerLunge = playerAtkRatio > 0 ? Math.sin(playerAtkRatio * Math.PI) * 16 : 0;
  const playerKnock = enemyAtkRatio > 0 ? -Math.sin(enemyAtkRatio * Math.PI) * 6 : 0;
  const px = width * 0.31 + playerLunge + playerKnock;
  const py = groundY - 24 + bob;

  const enemyLunge = enemyAtkRatio > 0 ? -Math.sin(enemyAtkRatio * Math.PI) * 16 : 0;
  const enemyKnock = playerAtkRatio > 0 ? Math.sin(playerAtkRatio * Math.PI) * 7 : 0;
  const enemyRadius = combat.enemy.isBoss ? 29 : 21;
  const ex = width * 0.74 + enemyLunge + enemyKnock;
  const ey = groundY - (enemyRadius + 4) - bob * 0.7;

  // 2. 編成中の仲間5枠を自キャラ背後へ配置＆攻撃弾描画
  const palSlots: readonly [number, number][] = [
    [-54, -4],
    [-40, -28],
    [-70, -24],
    [-56, -46],
    [-82, -6],
  ];
  for (let i = 0; i < 5; i++) {
    const cid = state.companions.equippedIds[i];
    if (!cid) continue;
    const cdef = COMPANION_MAP[cid];
    if (!cdef) continue;
    const [ox, oy] = palSlots[i]!;
    const flashRatio = (combat.companionFlashes[i] ?? 0) / 0.22;
    const lunge = flashRatio > 0 ? Math.sin(flashRatio * Math.PI) * 10 : 0;
    const cx = Math.max(16, px + ox + lunge);
    const cy = Math.max(36, groundY - 16 + oy + Math.sin(elapsedSec * 6 + i) * 2);

    ctx.fillStyle = flashRatio > 0 ? '#bbf7d0' : 'rgba(30, 41, 59, 0.88)';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cdef.icon, cx, cy + 1);

    // 仲間攻撃弾
    if (flashRatio > 0) {
      const p = 1 - flashRatio;
      const bx = cx + 10 + (ex - cx - 20) * p;
      const by = cy + (ey - cy) * p - Math.sin(p * Math.PI) * 10;
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(px, groundY + 2, 21, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ex, groundY + 2, combat.enemy.isBoss ? 30 : 21, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 時限バフオーラ（攻撃/攻速バフ発動中）
  if (combat.atkBuffTimer > 0 || combat.aspdBuffTimer > 0) {
    ctx.save();
    ctx.strokeStyle = combat.atkBuffTimer > 0 ? 'rgba(251, 146, 60, 0.7)' : 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, 27 + Math.sin(elapsedSec * 9) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (combat.enemy.isBoss) {
    const auraR = 32 + Math.sin(elapsedSec * 6) * 3.5;
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ex, groundY + 1, auraR, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 自キャラ描画
  const heroImg = getLoadedAssetImage('hero_idle');
  const branchColor =
    job.branch === 'warrior'
      ? '#38bdf8'
      : job.branch === 'archer'
        ? '#4ade80'
        : job.branch === 'mage'
          ? '#c084fc'
          : ASSET_MANIFEST.hero_idle.accentColor;

  if (heroImg) {
    ctx.drawImage(heroImg, px - 24, py - 24, 48, 48);
  } else {
    ctx.fillStyle = enemyAtkRatio > 0.3 ? '#fca5a5' : branchColor;
    ctx.beginPath();
    ctx.arc(px, py, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.font = '21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(job.icon, px, py + 1);
  }

  // 敵キャラ描画
  const enemyAssetId = combat.enemy.isBoss ? 'enemy_boss' : 'enemy_mob';
  const enemyImg = getLoadedAssetImage(enemyAssetId);
  if (enemyImg) {
    ctx.drawImage(enemyImg, ex - enemyRadius, ey - enemyRadius, enemyRadius * 2, enemyRadius * 2);
  } else {
    ctx.fillStyle =
      playerAtkRatio > 0.35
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

    ctx.font = combat.enemy.isBoss ? '27px sans-serif' : '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ASSET_MANIFEST[enemyAssetId].fallbackGlyph, ex, ey + 1);
  }

  // 3. ジョブ系統別の通常攻撃エフェクト
  if (playerAtkRatio > 0) {
    const progress = 1 - playerAtkRatio;
    ctx.save();
    if (job.branch === 'archer') {
      const ax = px + 18 + (ex - px - 26) * progress;
      const ay = py - 4;
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax - 20, ay);
      ctx.lineTo(ax + 6, ay);
      ctx.stroke();
    } else if (job.branch === 'mage') {
      const ox = px + 18 + (ex - px - 24) * progress;
      const oy = py - 8 - Math.sin(progress * Math.PI) * 14;
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(ox, oy, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = job.branch === 'warrior' ? '#38bdf8' : '#fef08a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ex - 10, ey, 24, -Math.PI * 0.65, Math.PI * 0.45);
      ctx.stroke();
    }

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + progress * 1.4;
      const dist = 9 + progress * 22;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#ffffff';
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.beginPath();
      ctx.arc(ex + Math.cos(angle) * dist, ey + Math.sin(angle) * dist, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. アクティブスキル発動エフェクト（雷柱・隕石・回復リング・バフオーラ・氷結波紋）
  if (combat.activeSkillVfx) {
    const vfx = combat.activeSkillVfx;
    const p = 1 - Math.max(0, Math.min(1, vfx.ttl / vfx.maxTtl));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
    if (vfx.effectKind === 'thunder') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 8 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.moveTo(ex, 0);
      ctx.lineTo(ex - 8, ey * 0.45);
      ctx.lineTo(ex + 6, ey * 0.72);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (vfx.effectKind === 'meteor') {
      const mx = ex - 60 * (1 - p);
      const my = 10 + (ey - 10) * p;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(mx, my, 12 + p * 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (vfx.effectKind === 'heal') {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(px, py, 16 + p * 26, 0, Math.PI * 2);
      ctx.stroke();
    } else if (vfx.effectKind === 'atk_buff' || vfx.effectKind === 'aspd_buff') {
      ctx.strokeStyle = vfx.effectKind === 'atk_buff' ? '#f97316' : '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(px, py, 18 + p * 30, 0, Math.PI * 2);
      ctx.stroke();
    } else if (vfx.effectKind === 'freeze_stun') {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 14 + p * 32, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 12 + p * 30, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 魔導師バースト波紋
  if (combat.lastBurstFlash > 0) {
    const bp = 1 - combat.lastBurstFlash / 0.3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - bp);
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ex, ey, 14 + bp * 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (combat.enemy.stunTimer > 0) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡STUN', ex + enemyRadius + 8, ey - 10);
  }

  // 5. HPバーは地面帯に固定配置（ダメージポップアップと完全分離）
  const drawFootHpBar = (
    cx: number,
    barW: number,
    hp: number,
    maxHp: number,
    color: string,
    label: string,
  ) => {
    const barY = groundY + 9;
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(cx - barW / 2, barY, barW, 10);
    ctx.fillStyle = color;
    ctx.fillRect(cx - barW / 2 + 1, barY + 1, (barW - 2) * ratio, 8);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - barW / 2, barY, barW, 10);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, cx, barY + 12);
  };

  drawFootHpBar(
    width * 0.28,
    114,
    combat.playerHp,
    stats.maxHp,
    '#22c55e',
    `${job.name} ${formatNumber(combat.playerHp)}`,
  );
  drawFootHpBar(
    width * 0.74,
    126,
    combat.enemy.hp,
    combat.enemy.maxHp,
    combat.enemy.isBoss ? '#f59e0b' : '#ef4444',
    combat.enemy.name,
  );

  // 6. ダメージポップアップ（頭上クリア領域へ浮遊、技能・仲間を色分け）
  for (const ev of combat.damageEvents) {
    const progress = 1 - Math.max(0, Math.min(1, ev.ttl / 0.85));
    const baseTx = ev.target === 'enemy' ? width * 0.74 : width * 0.31;
    const tx = baseTx + ev.offsetX * 28;
    const startY = (ev.target === 'enemy' ? ey - enemyRadius : py - 24) - 8;
    const ty = Math.max(28, startY - progress * 34);

    ctx.globalAlpha = Math.max(0, 1 - progress * 0.85);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let text = formatNumber(ev.amount);
    let color = '#ffffff';
    let font = 'bold 12px sans-serif';

    if (ev.kind === 'skill_crit') {
      text = `🌟技能会心 ${text}!`;
      color = '#f0abfc';
      font = 'bold 14px sans-serif';
    } else if (ev.kind === 'skill') {
      text = `✨${text}`;
      color = '#c084fc';
      font = 'bold 13px sans-serif';
    } else if (ev.kind === 'pal_crit') {
      text = `🐾会心 ${text}!`;
      color = '#bef264';
      font = 'bold 13px sans-serif';
    } else if (ev.kind === 'pal') {
      text = `🐾${text}`;
      color = '#86efac';
      font = 'bold 11px sans-serif';
    } else if (ev.kind === 'burst') {
      text = `✨魔力弾 ${text}!`;
      color = '#e879f9';
      font = 'bold 14px sans-serif';
    } else if (ev.kind === 'crit') {
      text = `会心 ${text}!`;
      color = '#facc15';
      font = 'bold 14px sans-serif';
    } else if (ev.kind === 'combo') {
      text = `連撃 ${text}`;
      color = '#38bdf8';
      font = 'bold 13px sans-serif';
    } else if (ev.kind === 'counter') {
      text = `反撃 ${text}`;
      color = '#fb923c';
      font = 'bold 13px sans-serif';
    } else if (ev.kind === 'evade') {
      text = '回避!';
      color = '#a5f3fc';
      font = 'bold 12px sans-serif';
    } else if (ev.kind === 'heal') {
      text = `+${text}`;
      color = '#4ade80';
      font = 'bold 11px sans-serif';
    } else if (ev.kind === 'stun') {
      text = 'ダウン!';
      color = '#fde047';
      font = 'bold 12px sans-serif';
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
