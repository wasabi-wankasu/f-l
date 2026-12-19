import { clearRawSave, loadRawSave, saveRawSave } from '../bridge/storage';
import { formatStageLabel, stepCombat, WAVES_PER_STAGE } from '../core/combat';
import {
  challengeBoss,
  equipPending,
  formatNumber,
  rubLamp,
  sellPending,
  upgradeLamp,
} from '../core/engine';
import { calcPlayerStats, compareEquipment, expRequiredForLevel } from '../core/equipment';
import { createPRNG } from '../core/prng';
import {
  applyOfflineRewards,
  createInitialGameState,
  deserializeSave,
  serializeSave,
} from '../core/save';
import {
  EQUIPMENT_SLOTS,
  SLOT_META,
  SUB_STAT_LABELS,
  type EquipmentItem,
  type EquipmentSlot,
  type GameState,
} from '../core/types';
import { getLampLevelEntry, getNextLampUpgradeCost, MAX_LAMP_LEVEL } from '../data/lampTable';
import { EQUIPMENT_RARITY_ORDER, RARITY_META } from '../data/rarities';
import { renderBattleCanvas } from './battleCanvas';

type TabId = 'equip' | 'stats' | 'rates' | 'settings';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDiff(val: number, suffix = ''): string {
  if (val > 0) return `<span class="diff-up">+${formatNumber(val)}${suffix}</span>`;
  if (val < 0) return `<span class="diff-down">-${formatNumber(Math.abs(val))}${suffix}</span>`;
  return `<span class="diff-flat">±0</span>`;
}

function formatFloatDiff(val: number): string {
  if (val > 0.0005) return `<span class="diff-up">+${val.toFixed(2)}</span>`;
  if (val < -0.0005) return `<span class="diff-down">${val.toFixed(2)}</span>`;
  return `<span class="diff-flat">±0</span>`;
}

export class GameApp {
  private root: HTMLElement;
  private state: GameState;
  private rng = createPRNG((Date.now() & 0xffffffff) >>> 0);
  private activeTab: TabId = 'equip';
  private inspectedSlot: EquipmentSlot | null = null;
  private showLampUpgradeModal = false;
  private showResetConfirmModal = false;
  private toastMsg = '';
  private toastTimer = 0;

  private canvasEl: HTMLCanvasElement | null = null;
  private rafId = 0;
  private lastFrameTs = 0;
  private elapsedSec = 0;
  private uiRefreshAccum = 0;
  private autoSaveAccum = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    const now = Date.now();
    const raw = loadRawSave();
    this.state = deserializeSave(raw, now);
    if (raw) {
      applyOfflineRewards(this.state, now);
    }
    this.persist();
    this.mountShell();
    this.renderUI();
    this.startLoop();

    window.addEventListener('pagehide', () => this.persist());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.persist();
      }
    });
  }

  private persist(): void {
    saveRawSave(serializeSave(this.state, Date.now()));
  }

  private showToast(msg: string): void {
    this.toastMsg = msg;
    this.toastTimer = 2.0;
    this.renderToast();
  }

  private mountShell(): void {
    this.root.innerHTML = `
      <div class="shell" data-testid="game-shell">
        <header class="top-bar" id="top-bar"></header>
        <div class="exp-bar-wrap"><div class="exp-bar-fill" id="exp-bar-fill"></div></div>
        <section class="battle-section">
          <canvas class="battle-canvas" id="battle-canvas"></canvas>
          <div class="battle-hud" id="battle-hud"></div>
        </section>
        <main class="main-content" id="main-content"></main>
        <nav class="bottom-nav" id="bottom-nav"></nav>
        <div id="modal-root"></div>
        <div id="toast-root"></div>
      </div>
    `;
    this.canvasEl = this.root.querySelector<HTMLCanvasElement>('#battle-canvas');
    this.bindDelegatedEvents();
  }

  private bindDelegatedEvents(): void {
    this.root.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
      if (!target) return;

      const action = target.dataset.action;
      switch (action) {
        case 'tab': {
          const tab = target.dataset.tab as TabId | undefined;
          if (tab) {
            this.activeTab = tab;
            this.inspectedSlot = null;
            this.renderUI();
          }
          break;
        }
        case 'rub-lamp': {
          const item = rubLamp(this.state, this.rng);
          if (!item) {
            this.showToast('ランプが足りません（戦闘や放置で獲得）');
          } else {
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'equip-pending': {
          const res = equipPending(this.state);
          if (res) {
            const msg =
              res.goldGained > 0
                ? `装備変更！旧装備売却 +${formatNumber(res.goldGained)}G / +${res.expGained}EXP`
                : '新しい装備を装着しました！';
            this.showToast(msg);
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'sell-pending': {
          const res = sellPending(this.state);
          if (res) {
            this.showToast(`売却 +${formatNumber(res.goldGained)}G / +${res.expGained}EXP`);
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'open-lamp-modal': {
          this.showLampUpgradeModal = true;
          this.renderModals();
          break;
        }
        case 'close-modal': {
          this.showLampUpgradeModal = false;
          this.showResetConfirmModal = false;
          this.inspectedSlot = null;
          this.state.lastOfflineReward = null;
          this.renderModals();
          break;
        }
        case 'upgrade-lamp': {
          if (upgradeLamp(this.state)) {
            this.showToast(`ランプLv.${this.state.lampLevel} に上昇！`);
            this.persist();
            this.renderUI();
          } else {
            this.showToast('金貨が足りません');
          }
          break;
        }
        case 'inspect-slot': {
          const slot = target.dataset.slot as EquipmentSlot | undefined;
          if (slot && this.state.equipped[slot]) {
            this.inspectedSlot = slot;
            this.renderModals();
          }
          break;
        }
        case 'challenge-boss': {
          if (challengeBoss(this.state)) {
            this.showToast(`ステージ ${formatStageLabel(this.state.combat.stage)} ボスに挑戦！`);
            this.renderHud();
          }
          break;
        }
        case 'manual-save': {
          this.persist();
          this.showToast('セーブしました');
          break;
        }
        case 'reset-save': {
          this.showResetConfirmModal = true;
          this.renderModals();
          break;
        }
        case 'confirm-reset-save': {
          clearRawSave();
          this.state = createInitialGameState(Date.now());
          this.showLampUpgradeModal = false;
          this.showResetConfirmModal = false;
          this.inspectedSlot = null;
          this.persist();
          this.showToast('セーブデータを初期化しました');
          this.renderUI();
          break;
        }
      }
    });
  }

  private startLoop(): void {
    const tick = (ts: number) => {
      if (this.lastFrameTs === 0) this.lastFrameTs = ts;
      const dt = Math.min(0.1, Math.max(0, (ts - this.lastFrameTs) / 1000));
      this.lastFrameTs = ts;
      this.elapsedSec += dt;

      stepCombat(this.state, dt, this.rng);

      if (this.canvasEl) {
        renderBattleCanvas(this.canvasEl, this.state, this.elapsedSec);
      }

      this.uiRefreshAccum += dt;
      if (this.uiRefreshAccum >= 0.25) {
        this.uiRefreshAccum = 0;
        this.renderTopBar();
        this.renderHud();
        this.updateLampCountText();
      }

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.toastMsg = '';
          this.renderToast();
        }
      }

      this.autoSaveAccum += dt;
      if (this.autoSaveAccum >= 5.0) {
        this.autoSaveAccum = 0;
        this.persist();
      }

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    window.cancelAnimationFrame(this.rafId);
  }

  private renderUI(): void {
    this.renderTopBar();
    this.renderHud();
    this.renderMainContent();
    this.renderBottomNav();
    this.renderModals();
    this.renderToast();
  }

  private renderTopBar(): void {
    const topBar = this.root.querySelector<HTMLElement>('#top-bar');
    const expFill = this.root.querySelector<HTMLElement>('#exp-bar-fill');
    if (!topBar || !expFill) return;

    const stats = calcPlayerStats(this.state);
    const reqExp = expRequiredForLevel(this.state.playerLevel);
    const expPct = Math.min(100, Math.round((this.state.playerExp / reqExp) * 100));
    expFill.style.width = `${expPct}%`;

    topBar.innerHTML = `
      <div class="player-badge">
        <span class="lv-pill" data-testid="player-level">Lv.${this.state.playerLevel}</span>
        <div class="power-block">
          <span class="power-label">総合戦力</span>
          <span class="power-value" data-testid="player-power">${formatNumber(stats.power)}</span>
        </div>
      </div>
      <div class="currency-row">
        <span class="curr-chip gold" data-testid="gold-value">🪙 ${formatNumber(this.state.gold)}</span>
        <span class="curr-chip gem" data-testid="gem-value">💎 ${formatNumber(this.state.gems)}</span>
      </div>
    `;
  }

  private renderHud(): void {
    const hud = this.root.querySelector<HTMLElement>('#battle-hud');
    if (!hud) return;

    const c = this.state.combat;
    const stageStr = formatStageLabel(c.stage);
    const phaseLabel = c.isBossFight
      ? 'BOSS戦'
      : c.bossLoopFarming
        ? '周回中'
        : `Wave ${c.wave}/${WAVES_PER_STAGE}`;

    hud.innerHTML = `
      <span class="stage-pill" data-testid="stage-label">ステージ ${stageStr} · ${phaseLabel}</span>
      ${
        !c.isBossFight
          ? `<button class="boss-btn" data-action="challenge-boss" data-testid="boss-btn">⚔️ ボス挑戦</button>`
          : ''
      }
    `;
  }

  private updateLampCountText(): void {
    const badge = this.root.querySelector<HTMLElement>('[data-testid="lamp-count"]');
    if (badge) {
      badge.textContent = `🪔 残 ${formatNumber(this.state.lamps)}`;
    }
    const rubBtn = this.root.querySelector<HTMLButtonElement>('[data-testid="rub-lamp-btn"]');
    if (rubBtn) {
      rubBtn.disabled = this.state.lamps <= 0;
    }
  }

  private renderMainContent(): void {
    const main = this.root.querySelector<HTMLElement>('#main-content');
    if (!main) return;

    if (this.activeTab === 'equip') {
      const nextCost = getNextLampUpgradeCost(this.state.lampLevel);
      const canUpgrade = nextCost !== null && this.state.gold >= nextCost;

      const slotsHtml = EQUIPMENT_SLOTS.map((slot) => {
        const item = this.state.equipped[slot];
        const slotMeta = SLOT_META[slot];
        if (!item) {
          return `
            <button class="slot-card" data-action="inspect-slot" data-slot="${slot}" data-testid="slot-${slot}">
              <span class="slot-rarity" style="color:#64748b">未装備</span>
              <span class="slot-icon">${slotMeta.icon}</span>
              <span class="slot-meta">${slotMeta.label}</span>
            </button>
          `;
        }
        const rMeta = RARITY_META[item.rarity];
        return `
          <button
            class="slot-card"
            data-action="inspect-slot"
            data-slot="${slot}"
            data-testid="slot-${slot}"
            style="border-color:${rMeta.color}; background:${rMeta.bgColor}"
          >
            <span class="slot-rarity" style="color:${rMeta.color}">${rMeta.label}</span>
            <span class="slot-icon">${slotMeta.icon}</span>
            <span class="slot-meta">Lv.${item.level}</span>
          </button>
        `;
      }).join('');

      main.innerHTML = `
        <div class="slots-grid" data-testid="slots-grid">${slotsHtml}</div>
        <section class="lamp-zone">
          <div class="lamp-controls-top">
            <button
              class="lamp-lv-btn ${canUpgrade ? 'ready' : ''}"
              data-action="open-lamp-modal"
              data-testid="lamp-lv-btn"
            >
              <span>ランプ Lv.${this.state.lampLevel}</span>
              <span style="color:${canUpgrade ? '#facc15' : '#94a3b8'}">${
                nextCost === null ? 'MAX' : canUpgrade ? '▲強化可' : '確率/強化'
              }</span>
            </button>
            <span class="lamp-count-badge" data-testid="lamp-count">🪔 残 ${formatNumber(this.state.lamps)}</span>
          </div>
          <button
            class="lamp-rub-btn"
            data-action="rub-lamp"
            data-testid="rub-lamp-btn"
            ${this.state.lamps <= 0 ? 'disabled' : ''}
          >
            <span class="lamp-rub-icon">🪔</span>
            <span class="lamp-rub-text">タップしてランプを磨く</span>
          </button>
          <div class="lamp-sub-note">
            累計開封: ${formatNumber(this.state.totalLampsOpened)}回 · 討伐: ${formatNumber(this.state.combat.killsTotal)}体
          </div>
        </section>
      `;
      return;
    }

    if (this.activeTab === 'stats') {
      const stats = calcPlayerStats(this.state);
      const reqExp = expRequiredForLevel(this.state.playerLevel);
      main.innerHTML = `
        <div class="panel-card">
          <h2 class="panel-title">基礎ステータス</h2>
          <div class="stat-grid">
            <div class="stat-row"><span>体力</span><span>${formatNumber(stats.maxHp)}</span></div>
            <div class="stat-row"><span>攻撃力</span><span>${formatNumber(stats.atk)}</span></div>
            <div class="stat-row"><span>防御力</span><span>${formatNumber(stats.def)}</span></div>
            <div class="stat-row"><span>攻撃速度</span><span>${stats.aspd.toFixed(2)}/s</span></div>
            <div class="stat-row"><span>経験値</span><span>${formatNumber(this.state.playerExp)} / ${formatNumber(reqExp)}</span></div>
            <div class="stat-row"><span>到達ステージ</span><span>${formatStageLabel(this.state.combat.stage)}</span></div>
          </div>
        </div>
        <div class="panel-card">
          <h2 class="panel-title">上級属性（特殊OP）</h2>
          <div class="stat-grid">
            <div class="stat-row"><span>会心率</span><span>${stats.crit.toFixed(1)}%</span></div>
            <div class="stat-row"><span>連撃率</span><span>${stats.combo.toFixed(1)}%</span></div>
            <div class="stat-row"><span>反撃率</span><span>${stats.counter.toFixed(1)}%</span></div>
            <div class="stat-row"><span>回避率</span><span>${stats.evasion.toFixed(1)}%</span></div>
            <div class="stat-row"><span>ダウン率</span><span>${stats.stun.toFixed(1)}%</span></div>
            <div class="stat-row"><span>吸血率</span><span>${stats.lifesteal.toFixed(1)}%</span></div>
            <div class="stat-row"><span>技能会心</span><span>${stats.skillCrit.toFixed(1)}%</span></div>
            <div class="stat-row"><span>仲間会心</span><span>${stats.palCrit.toFixed(1)}%</span></div>
          </div>
        </div>
      `;
      return;
    }

    if (this.activeTab === 'rates') {
      const entry = getLampLevelEntry(this.state.lampLevel);
      const chips = EQUIPMENT_RARITY_ORDER.map((r) => {
        const rate = entry.rates[r] ?? 0;
        const meta = RARITY_META[r];
        return `
          <div class="rate-chip" style="border:1px solid ${rate > 0 ? meta.color : '#334155'}; opacity:${rate > 0 ? 1 : 0.45}">
            <span style="color:${meta.color}">${meta.label}</span>
            <span>${rate.toFixed(3)}%</span>
          </div>
        `;
      }).join('');

      main.innerHTML = `
        <div class="panel-card">
          <h2 class="panel-title">ランプ Lv.${this.state.lampLevel} 排出確率（本家準拠）</h2>
          <div class="rate-table">${chips}</div>
          <div class="lamp-sub-note">最大 Lv.${MAX_LAMP_LEVEL}（Lv24でEX / Lv28でEX+ 解禁）</div>
        </div>
      `;
      return;
    }

    main.innerHTML = `
      <div class="panel-card">
        <h2 class="panel-title">セーブ ＆ システム（v0.1.0）</h2>
        <div class="lamp-sub-note" style="text-align:left">
          完全オフライン動作。セーブデータは5秒ごとに自動保存され、次回起動時に最大24時間分のオフライン放置報酬が付与されます。
        </div>
        <div class="action-row">
          <button class="btn btn-primary" data-action="manual-save" data-testid="manual-save-btn">手動セーブ</button>
          <button class="btn btn-danger" data-action="reset-save" data-testid="reset-save-btn">データ初期化</button>
        </div>
      </div>
    `;
  }

  private renderBottomNav(): void {
    const nav = this.root.querySelector<HTMLElement>('#bottom-nav');
    if (!nav) return;

    const tabs: { id: TabId; icon: string; label: string }[] = [
      { id: 'equip', icon: '🪔', label: '装備' },
      { id: 'stats', icon: '📊', label: '能力' },
      { id: 'rates', icon: '🎲', label: '確率' },
      { id: 'settings', icon: '⚙️', label: '設定' },
    ];

    nav.innerHTML = tabs
      .map(
        (t) => `
      <button
        class="nav-btn ${this.activeTab === t.id ? 'active' : ''}"
        data-action="tab"
        data-tab="${t.id}"
        data-testid="nav-${t.id}"
      >
        <span>${t.icon}</span>
        <span>${t.label}</span>
      </button>
    `,
      )
      .join('');
  }

  private renderEquipBox(title: string, item: EquipmentItem | null): string {
    if (!item) {
      return `
        <div class="equip-panel">
          <span class="equip-tag">${title}</span>
          <span class="equip-name" style="color:#64748b">未装備</span>
        </div>
      `;
    }
    const rMeta = RARITY_META[item.rarity];
    const subHtml = item.subStats
      .map(
        (s) =>
          `<div class="equip-line"><span>${SUB_STAT_LABELS[s.type]}</span><span style="color:#fde68a">+${s.value.toFixed(1)}%</span></div>`,
      )
      .join('');

    return `
      <div class="equip-panel" style="border-color:${rMeta.color}">
        <span class="equip-tag">${title}</span>
        <span class="equip-name" style="color:${rMeta.color}">[${rMeta.label}] ${escapeHtml(item.name)}</span>
        <div class="equip-line"><span>Lv / 戦力</span><span>Lv.${item.level} / ${formatNumber(item.power)}</span></div>
        <div class="equip-line"><span>体力</span><span>${formatNumber(item.hp)}</span></div>
        <div class="equip-line"><span>攻撃</span><span>${formatNumber(item.atk)}</span></div>
        <div class="equip-line"><span>防御</span><span>${formatNumber(item.def)}</span></div>
        <div class="equip-line"><span>攻速</span><span>+${item.aspd.toFixed(2)}</span></div>
        ${subHtml}
      </div>
    `;
  }

  private renderModals(): void {
    const modalRoot = this.root.querySelector<HTMLElement>('#modal-root');
    if (!modalRoot) return;

    // 1. オフライン放置報酬モーダル（最優先）
    if (this.state.lastOfflineReward) {
      const r = this.state.lastOfflineReward;
      const mins = Math.floor(r.elapsedSeconds / 60);
      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="offline-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">🎁 オフライン放置報酬</h3>
            </div>
            <div class="lamp-sub-note" style="text-align:left">離席時間: ${mins}分（最大24時間）</div>
            <div class="stat-grid">
              <div class="stat-row"><span>金貨</span><span class="diff-up">+${formatNumber(r.gold)}</span></div>
              <div class="stat-row"><span>ランプ</span><span class="diff-up">+${formatNumber(r.lamps)}</span></div>
              <div class="stat-row"><span>経験値</span><span class="diff-up">+${formatNumber(r.exp)}</span></div>
            </div>
            <button class="btn btn-primary" data-action="close-modal" data-testid="offline-ok-btn">受け取る</button>
          </div>
        </div>
      `;
      return;
    }

    // 2. 新装備比較モーダル
    if (this.state.pendingEquipment) {
      const pending = this.state.pendingEquipment;
      const current = this.state.equipped[pending.slot] ?? null;
      const cmp = compareEquipment(current, pending);
      const sellTarget = current ?? pending;
      const sellMeta = RARITY_META[sellTarget.rarity];
      const pendingSellMeta = RARITY_META[pending.rarity];

      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="compare-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${SLOT_META[pending.slot].icon} 新装備を獲得！</h3>
            </div>
            <div class="power-diff-banner" data-testid="power-diff">
              戦力変化: ${formatDiff(cmp.powerDiff)}
            </div>
            <div class="compare-cols">
              ${this.renderEquipBox('現在の装備', current)}
              ${this.renderEquipBox('新しい装備', pending)}
            </div>
            <div class="stat-grid">
              <div class="stat-row"><span>HP差分</span><span>${formatDiff(cmp.hpDiff)}</span></div>
              <div class="stat-row"><span>攻撃差分</span><span>${formatDiff(cmp.atkDiff)}</span></div>
              <div class="stat-row"><span>防御差分</span><span>${formatDiff(cmp.defDiff)}</span></div>
              <div class="stat-row"><span>攻速差分</span><span>${formatFloatDiff(cmp.aspdDiff)}</span></div>
            </div>
            <div class="action-row">
              <button class="btn btn-sell" data-action="sell-pending" data-testid="sell-btn">
                売却 (+${pendingSellMeta.sellGold}G)
              </button>
              <button class="btn btn-primary" data-action="equip-pending" data-testid="equip-btn">
                装備${current ? ` (旧+${sellMeta.sellGold}G)` : ''}
              </button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // 3. ランプLvアップモーダル
    if (this.showLampUpgradeModal) {
      const entry = getLampLevelEntry(this.state.lampLevel);
      const nextCost = getNextLampUpgradeCost(this.state.lampLevel);
      const canUpgrade = nextCost !== null && this.state.gold >= nextCost;
      const chips = EQUIPMENT_RARITY_ORDER.filter((r) => (entry.rates[r] ?? 0) > 0)
        .map((r) => {
          const meta = RARITY_META[r];
          return `
            <div class="rate-chip" style="border:1px solid ${meta.color}">
              <span style="color:${meta.color}">${meta.label}</span>
              <span>${(entry.rates[r] ?? 0).toFixed(3)}%</span>
            </div>
          `;
        })
        .join('');

      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="lamp-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">🪔 ランプ強化（Lv.${this.state.lampLevel} / ${MAX_LAMP_LEVEL}）</h3>
              <button class="close-btn" data-action="close-modal">閉じる</button>
            </div>
            <div class="rate-table">${chips}</div>
            <div class="stat-row">
              <span>次Lv必要金貨</span>
              <span style="color:#facc15">${nextCost === null ? 'MAX' : `${formatNumber(nextCost)} G`}</span>
            </div>
            <button
              class="btn btn-primary"
              data-action="upgrade-lamp"
              data-testid="confirm-lamp-upgrade-btn"
              ${!canUpgrade ? 'disabled' : ''}
            >
              ${nextCost === null ? '最大レベル達成' : `Lv.${this.state.lampLevel + 1} へ強化`}
            </button>
          </div>
        </div>
      `;
      return;
    }

    // 4. 装備中スロット詳細モーダル
    if (this.inspectedSlot && this.state.equipped[this.inspectedSlot]) {
      const item = this.state.equipped[this.inspectedSlot] as EquipmentItem;
      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="inspect-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${SLOT_META[item.slot].icon} 装備詳細</h3>
              <button class="close-btn" data-action="close-modal">閉じる</button>
            </div>
            ${this.renderEquipBox('装備中', item)}
          </div>
        </div>
      `;
      return;
    }

    // 5. データ初期化確認モーダル
    if (this.showResetConfirmModal) {
      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="reset-confirm-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">⚠️ データ初期化の確認</h3>
            </div>
            <div class="lamp-sub-note" style="text-align:left">
              現在の進行・装備・通貨がすべて初期化されます。本当にリセットしますか？
            </div>
            <div class="action-row">
              <button class="btn btn-secondary" data-action="close-modal">キャンセル</button>
              <button class="btn btn-danger" data-action="confirm-reset-save" data-testid="confirm-reset-btn">初期化する</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    modalRoot.innerHTML = '';
  }

  private renderToast(): void {
    const toastRoot = this.root.querySelector<HTMLElement>('#toast-root');
    if (!toastRoot) return;
    toastRoot.innerHTML = this.toastMsg
      ? `<div class="toast">${escapeHtml(this.toastMsg)}</div>`
      : '';
  }
}
