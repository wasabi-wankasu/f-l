import { clearRawSave, loadRawSave, saveRawSave } from '../bridge/storage';
import { formatStageLabel, stepCombat, triggerSkillSlot, WAVES_PER_STAGE } from '../core/combat';
import {
  challengeDungeon,
  DUNGEON_MAX_KEYS,
  DUNGEONS,
  getDungeonFloorReward,
  getEffectiveKeyRegenSec,
  hasAnyDungeonKeys,
  regenDungeonKeys,
  sweepDungeon,
  type DungeonBattleReport,
} from '../core/dungeons';
import {
  challengeBoss,
  equipPending,
  formatNumber,
  getEffectiveLampUpgradeCost,
  rubLamp,
  sellPending,
  stepAutoLamp,
  toggleExcludedSubStat,
  upgradeLamp,
} from '../core/engine';
import {
  calcPlayerStats,
  compareEquipment,
  expRequiredForLevel,
  getUnlockedFilterSlots,
} from '../core/equipment';
import {
  autoEquipBest,
  canAffordGachaPull,
  getGachaLevelEntry,
  getGachaPullCost,
  getMaxGachaLevel,
  getNextGachaLevelRequiredPulls,
  hasUpgradeableCollection,
  pullGacha,
  shardsRequiredForUpgrade,
  toggleEquipItem,
  upgradeAllCollection,
  upgradeCollectionEntry,
  type GachaBannerType,
  type GachaPullCount,
  type GachaPullSummary,
} from '../core/gacha';
import {
  canEvolveTo,
  canRespecJob,
  evolveJob,
  getJobDefinition,
  hasAvailableJobEvolution,
  respecJob,
} from '../core/jobs';
import { claimCurrentMission, getCurrentMissionStatus } from '../core/missions';
import { createPRNG } from '../core/prng';
import {
  calcRelicBonuses,
  equipRelic,
  getRelicUpgradeShardCost,
  hasAffordableRelicAction,
  unlockOrUpgradeRelic,
} from '../core/relics';
import {
  calcResearchBonuses,
  getResearchUpgradeCost,
  hasAffordableResearch,
  RESEARCH_NODES,
  upgradeResearchNode,
} from '../core/research';
import {
  applyOfflineRewards,
  createInitialGameState,
  deserializeSave,
  serializeSave,
  validateSaveJson,
} from '../core/save';
import {
  EQUIPMENT_SLOTS,
  SLOT_META,
  SUB_STAT_LABELS,
  SUB_STAT_TYPES,
  type AutoLampSessionStats,
  type DungeonId,
  type EquipmentItem,
  type EquipmentSlot,
  type GameState,
  type SubStatType,
} from '../core/types';
import { COMPANION_MAP, COMPANIONS } from '../data/companions';
import { JOB_RESPEC_GOLD_COST, JOBS, type JobId } from '../data/jobs';
import { getLampLevelEntry, MAX_LAMP_LEVEL } from '../data/lampTable';
import {
  EQUIPMENT_RARITY_ORDER,
  GACHA_RARITY_ORDER,
  RARITY_META,
  rarityRank,
  type EquipmentRarity,
} from '../data/rarities';
import {
  RELIC_MAP,
  RELIC_MAX_LEVEL,
  RELIC_SLOT_LABELS,
  RELIC_SLOTS,
  RELICS,
} from '../data/relics';
import type { ResearchNodeId } from '../data/research';
import {
  ASSET_MANIFEST,
  getCompanionAssetId,
  getHeroAssetId,
  preloadAssets,
} from '../assets/manifest';
import { SKILL_MAP, SKILLS } from '../data/skills';
import { renderBattleCanvas } from './battleCanvas';
import {
  renderActionSvg,
  renderCurrencySvg,
  renderNavSvg,
  renderRelicSlotSvg,
  renderResearchSvg,
  renderSkillSvg,
  renderSlotSvg,
} from './icons';
import { sfx } from './sfx';

type TabId = 'equip' | 'gacha' | 'dungeons' | 'growth' | 'detail';
type GrowthSubTab = 'jobs' | 'relics' | 'research';
type DetailSubTab = 'stats' | 'settings';

const AUTO_LAMP_INTERVAL_SEC = 0.26;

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

function getRareDropBanner(rarity: EquipmentRarity): { label: string; bg: string } | null {
  const rank = rarityRank(rarity);
  if (rank >= 9) return { label: '👑 MYTHIC DROP!!', bg: 'linear-gradient(90deg, #22d3ee, #fde047, #f472b6)' };
  if (rank >= 6) return { label: '🌟 LEGENDARY DROP!', bg: 'linear-gradient(90deg, #facc15, #f472b6)' };
  if (rank >= 4) return { label: '✨ RARE DROP!', bg: 'linear-gradient(90deg, #fb923c, #f87171)' };
  return null;
}

export class GameApp {
  private root: HTMLElement;
  private state: GameState;
  private rng = createPRNG((Date.now() & 0xffffffff) >>> 0);
  private activeTab: TabId = 'equip';
  private gachaBanner: GachaBannerType = 'skill';
  private growthSubTab: GrowthSubTab = 'jobs';
  private detailSubTab: DetailSubTab = 'stats';

  private inspectedSlot: EquipmentSlot | null = null;
  private inspectedCollection: { banner: GachaBannerType; id: string } | null = null;
  private showLampUpgradeModal = false;
  private showAutoLampModal = false;
  private showGachaRatesModal = false;
  private lastGachaSummary: GachaPullSummary | null = null;
  private lastDungeonReport: DungeonBattleReport | null = null;
  private showResetConfirmModal = false;
  private backupJsonDraft = '';
  private toastMsg = '';
  private toastTimer = 0;

  private autoSession: AutoLampSessionStats = {
    soldCount: 0,
    goldGained: 0,
    expGained: 0,
    levelsGained: 0,
  };
  private autoLampAccum = 0;
  private keyRegenAccum = 0;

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
    sfx.setEnabled(this.state.settings.sfxEnabled);
    preloadAssets();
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
    this.toastTimer = 2.2;
    this.renderToast();
  }

  private resetMainScroll(): void {
    const main = this.root.querySelector<HTMLElement>('#main-content');
    if (main) main.scrollTop = 0;
  }

  private spawnLampFloat(text: string | null, withBurst = true): void {
    const layer = this.root.querySelector<HTMLElement>('[data-role="lamp-float-layer"]');
    if (!layer) return;
    if (withBurst) {
      const ring = document.createElement('div');
      ring.className = 'lamp-burst-ring';
      layer.appendChild(ring);
      window.setTimeout(() => ring.remove(), 600);
    }
    if (text) {
      const label = document.createElement('div');
      label.className = 'lamp-float-text';
      label.textContent = text;
      layer.appendChild(label);
      window.setTimeout(() => label.remove(), 1000);
    }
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
        <div class="skill-bar-wrap" id="skill-bar-wrap"></div>
        <div class="mission-bar-wrap" id="mission-bar-wrap"></div>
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
    this.root.addEventListener('input', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.dataset.action === 'backup-input') {
        this.backupJsonDraft = (target as HTMLTextAreaElement).value;
      }
    });

    this.root.addEventListener('change', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.dataset.action === 'auto-min-rarity') {
        const val = (target as HTMLSelectElement).value as EquipmentRarity;
        if (val in RARITY_META) {
          this.state.autoLamp.minRarity = val;
          this.persist();
          this.renderModals();
        }
      } else if (target.dataset.action === 'auto-stop-power') {
        this.state.autoLamp.stopOnPowerUp = (target as HTMLInputElement).checked;
        this.persist();
      } else if (target.dataset.action === 'toggle-sfx') {
        this.state.settings.sfxEnabled = (target as HTMLInputElement).checked;
        sfx.setEnabled(this.state.settings.sfxEnabled);
        this.persist();
        if (this.state.settings.sfxEnabled) sfx.playReward();
      }
    });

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
            this.resetMainScroll();
          }
          break;
        }
        case 'gacha-banner': {
          const b = target.dataset.banner as GachaBannerType | undefined;
          if (b) {
            this.gachaBanner = b;
            this.renderMainContent();
            this.resetMainScroll();
          }
          break;
        }
        case 'growth-subtab': {
          const st = target.dataset.subtab as GrowthSubTab | undefined;
          if (st) {
            this.growthSubTab = st;
            this.renderMainContent();
            this.resetMainScroll();
          }
          break;
        }
        case 'detail-subtab': {
          const st = target.dataset.subtab as DetailSubTab | undefined;
          if (st) {
            this.detailSubTab = st;
            this.renderMainContent();
            this.resetMainScroll();
          }
          break;
        }
        case 'toggle-skill-auto': {
          this.state.skills.autoCast = !this.state.skills.autoCast;
          this.persist();
          this.renderSkillBar();
          break;
        }
        case 'cast-skill-slot': {
          const idx = Number(target.dataset.slot);
          if (Number.isInteger(idx) && triggerSkillSlot(this.state, idx, this.rng)) {
            this.renderSkillBar();
          }
          break;
        }
        case 'claim-mission': {
          const claimed = claimCurrentMission(this.state);
          if (claimed) {
            sfx.playReward();
            this.showToast(
              `任務達成！ ランプ+${claimed.lamps} ダイヤ+${claimed.gems} 欠片+5 鉱石+6`,
            );
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'rub-lamp': {
          this.state.autoLamp.enabled = false;
          const item = rubLamp(this.state, this.rng);
          if (!item) {
            this.showToast('ランプが足りません（戦闘・試練・任務で獲得）');
          } else {
            sfx.playLampDrop(item.rarity);
            this.persist();
            this.renderUI();
            this.spawnLampFloat(`[${item.rarity}] ${item.name}`, true);
          }
          break;
        }
        case 'toggle-auto-lamp': {
          if (this.state.autoLamp.enabled) {
            this.state.autoLamp.enabled = false;
            this.showToast('オート開封を停止しました');
            this.renderUI();
          } else {
            if (this.state.lamps <= 0) {
              this.showToast('ランプが足りません');
              return;
            }
            this.autoSession = { soldCount: 0, goldGained: 0, expGained: 0, levelsGained: 0 };
            this.autoLampAccum = AUTO_LAMP_INTERVAL_SEC;
            this.state.autoLamp.enabled = true;
            this.renderUI();
          }
          break;
        }
        case 'open-auto-modal': {
          this.showAutoLampModal = true;
          this.renderModals();
          break;
        }
        case 'toggle-desired-sub': {
          const stat = target.dataset.stat as SubStatType | undefined;
          if (!stat) return;
          const list = this.state.autoLamp.desiredSubStats;
          const idx = list.indexOf(stat);
          if (idx >= 0) list.splice(idx, 1);
          else if (list.length < 4) list.push(stat);
          this.persist();
          this.renderModals();
          break;
        }
        case 'toggle-exclude-sub': {
          const stat = target.dataset.stat as SubStatType | undefined;
          if (!stat) return;
          if (!toggleExcludedSubStat(this.state, stat)) {
            this.showToast('属性除外スロット上限です（Lv12/20/26解放）');
          } else {
            this.persist();
            this.renderModals();
          }
          break;
        }
        case 'equip-pending': {
          const res = equipPending(this.state);
          if (res) {
            if (res.levelsGained > 0) sfx.playFanfare();
            else sfx.playEquip();
            const msg =
              res.goldGained > 0
                ? `装備変更！旧装備 +${formatNumber(res.goldGained)}G / +${res.expGained}EXP`
                : '新しい装備を装着しました！';
            this.showToast(msg);
            this.persist();
            this.renderUI();
            if (res.goldGained > 0) {
              this.spawnLampFloat(`+${formatNumber(res.goldGained)}G / +${res.expGained}EXP`, true);
            } else {
              this.spawnLampFloat('装備更新!', true);
            }
          }
          break;
        }
        case 'sell-pending': {
          const res = sellPending(this.state);
          if (res) {
            if (res.levelsGained > 0) sfx.playFanfare();
            else sfx.playSell();
            this.showToast(`売却 +${formatNumber(res.goldGained)}G / +${res.expGained}EXP`);
            this.persist();
            this.renderUI();
            this.spawnLampFloat(`+${formatNumber(res.goldGained)}G / +${res.expGained}EXP`, true);
          }
          break;
        }
        case 'open-lamp-modal': {
          this.showLampUpgradeModal = true;
          this.renderModals();
          break;
        }
        case 'open-gacha-rates': {
          this.showGachaRatesModal = true;
          this.renderModals();
          break;
        }
        case 'pull-gacha': {
          const count = Number(target.dataset.count) as GachaPullCount;
          if (count !== 1 && count !== 15 && count !== 35) return;
          const summary = pullGacha(this.state, this.gachaBanner, count, this.rng);
          if (!summary) {
            this.showToast('ダイヤまたはガチャ券が足りません');
            return;
          }
          sfx.playGacha();
          this.lastGachaSummary = summary;
          this.persist();
          this.renderUI();
          break;
        }
        case 'upgrade-all-gacha': {
          const ups = upgradeAllCollection(this.state, this.gachaBanner);
          if (ups > 0) {
            sfx.playFanfare();
            this.showToast(`一括強化完了！ 合計 +${ups} Lvアップ`);
            this.persist();
            this.renderUI();
          } else {
            this.showToast('強化可能な欠片がありません');
          }
          break;
        }
        case 'auto-equip-gacha': {
          const eqCount = autoEquipBest(this.state, this.gachaBanner);
          sfx.playEquip();
          this.showToast(`最強自動編成（${eqCount}枠）を適用しました`);
          this.persist();
          this.renderUI();
          break;
        }
        case 'inspect-collection': {
          const id = target.dataset.id;
          const banner = (target.dataset.banner as GachaBannerType | undefined) ?? this.gachaBanner;
          if (id) {
            this.inspectedCollection = { banner, id };
            this.renderModals();
          }
          break;
        }
        case 'modal-toggle-equip-coll': {
          if (!this.inspectedCollection) return;
          const { banner, id } = this.inspectedCollection;
          if (toggleEquipItem(this.state, banner, id)) {
            sfx.playEquip();
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'modal-upgrade-coll': {
          if (!this.inspectedCollection) return;
          const { banner, id } = this.inspectedCollection;
          const owned = banner === 'skill' ? this.state.skills.owned : this.state.companions.owned;
          const ups = upgradeCollectionEntry(owned, id);
          if (ups > 0) {
            sfx.playFanfare();
            this.showToast(`Lv +${ups} 強化しました！`);
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'unlock-upgrade-relic': {
          const rid = target.dataset.relic;
          if (rid && unlockOrUpgradeRelic(this.state, rid)) {
            sfx.playFanfare();
            const def = RELIC_MAP[rid]!;
            this.showToast(`${def.icon} ${def.name} Lv.${this.state.relics.levels[rid]} に強化！`);
            this.persist();
            this.renderUI();
          } else {
            this.showToast('遺物欠片が足りません');
          }
          break;
        }
        case 'equip-relic': {
          const rid = target.dataset.relic;
          if (rid && equipRelic(this.state, rid)) {
            sfx.playEquip();
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'upgrade-research': {
          const nid = target.dataset.node as ResearchNodeId | undefined;
          if (nid && upgradeResearchNode(this.state, nid)) {
            sfx.playReward();
            this.showToast(`研究完了！ Lv.${this.state.research.levels[nid]}`);
            this.persist();
            this.renderUI();
          } else {
            this.showToast('金貨または鉱石が足りません');
          }
          break;
        }
        case 'challenge-dungeon': {
          const did = target.dataset.dungeon as DungeonId | undefined;
          if (!did) return;
          const report = challengeDungeon(this.state, did, this.rng);
          if (!report) {
            this.showToast('挑戦鍵が足りません');
            return;
          }
          if (report.victory) sfx.playFanfare();
          this.lastDungeonReport = report;
          this.persist();
          this.renderUI();
          break;
        }
        case 'sweep-dungeon': {
          const did = target.dataset.dungeon as DungeonId | undefined;
          const times = Number(target.dataset.times || '1');
          if (!did) return;
          const res = sweepDungeon(this.state, did, times);
          if (!res) {
            this.showToast('クリア済み階層または鍵が不足しています');
            return;
          }
          sfx.playReward();
          const parts: string[] = [];
          if (res.reward.lamps > 0) parts.push(`🪔+${formatNumber(res.reward.lamps)}`);
          if (res.reward.gems > 0) parts.push(`💎+${formatNumber(res.reward.gems)}`);
          if (res.reward.gold > 0) parts.push(`🪙+${formatNumber(res.reward.gold)}`);
          if (res.reward.relicShards > 0) parts.push(`🏺+${res.reward.relicShards}`);
          if (res.reward.ore > 0) parts.push(`⛏️+${res.reward.ore}`);
          this.showToast(`Lv.${res.floor} を${res.count}回掃討！ ${parts.join(' ')}`);
          this.persist();
          this.renderUI();
          break;
        }
        case 'close-modal': {
          this.showLampUpgradeModal = false;
          this.showAutoLampModal = false;
          this.showGachaRatesModal = false;
          this.showResetConfirmModal = false;
          this.lastGachaSummary = null;
          this.lastDungeonReport = null;
          this.inspectedSlot = null;
          this.inspectedCollection = null;
          this.state.lastOfflineReward = null;
          this.renderModals();
          break;
        }
        case 'upgrade-lamp': {
          if (upgradeLamp(this.state)) {
            sfx.playFanfare();
            this.showToast(`ランプLv.${this.state.lampLevel} に上昇！`);
            this.persist();
            this.renderUI();
          } else {
            this.showToast('金貨が足りません');
          }
          break;
        }
        case 'evolve-job': {
          const targetJob = target.dataset.job as JobId | undefined;
          if (targetJob && evolveJob(this.state, targetJob)) {
            sfx.playFanfare();
            const def = getJobDefinition(targetJob);
            this.showToast(`${def.icon} ${def.name} へ進化しました！`);
            this.persist();
            this.renderUI();
          }
          break;
        }
        case 'respec-job': {
          if (respecJob(this.state)) {
            sfx.playEquip();
            this.showToast('転職リセット完了！別ルートを選び直せます');
            this.persist();
            this.renderUI();
          } else {
            this.showToast(`金貨 ${formatNumber(JOB_RESPEC_GOLD_COST)}G が必要です`);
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
        case 'export-save': {
          const json = serializeSave(this.state, Date.now());
          this.backupJsonDraft = json;
          this.renderMainContent();
          const area = this.root.querySelector<HTMLTextAreaElement>('[data-testid="backup-textarea"]');
          if (area) {
            area.value = json;
            area.focus();
            area.select();
          }
          if (navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(json).then(
              () => this.showToast('セーブJSONを書き出し＆コピーしました'),
              () => this.showToast('セーブJSONをテキスト欄に書き出しました'),
            );
          } else {
            this.showToast('セーブJSONをテキスト欄に書き出しました');
          }
          break;
        }
        case 'import-save': {
          const area = this.root.querySelector<HTMLTextAreaElement>('[data-testid="backup-textarea"]');
          const rawText = area ? area.value : this.backupJsonDraft;
          const validation = validateSaveJson(rawText, Date.now());
          if (!validation.ok) {
            this.showToast(`復元失敗: ${validation.error}`);
            return;
          }
          this.state = validation.state;
          sfx.setEnabled(this.state.settings.sfxEnabled);
          sfx.playFanfare();
          this.persist();
          this.showToast('セーブデータを安全に復元しました！');
          this.renderUI();
          break;
        }
        case 'manual-save': {
          this.persist();
          sfx.playReward();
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
          sfx.setEnabled(this.state.settings.sfxEnabled);
          this.autoSession = { soldCount: 0, goldGained: 0, expGained: 0, levelsGained: 0 };
          this.showLampUpgradeModal = false;
          this.showAutoLampModal = false;
          this.showGachaRatesModal = false;
          this.showResetConfirmModal = false;
          this.lastGachaSummary = null;
          this.lastDungeonReport = null;
          this.inspectedSlot = null;
          this.inspectedCollection = null;
          this.backupJsonDraft = '';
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

      this.keyRegenAccum += dt;
      if (this.keyRegenAccum >= 1.0) {
        const wholeSec = Math.floor(this.keyRegenAccum);
        this.keyRegenAccum -= wholeSec;
        regenDungeonKeys(this.state, wholeSec);
      }

      if (this.state.autoLamp.enabled) {
        this.autoLampAccum += dt;
        if (this.autoLampAccum >= AUTO_LAMP_INTERVAL_SEC) {
          this.autoLampAccum = 0;
          const res = stepAutoLamp(this.state, this.rng, this.autoSession);
          if (res.action === 'stopped_match') {
            sfx.playLampDrop(res.item.rarity);
            this.showToast(`条件一致！[${res.item.rarity}] ${res.item.name} で停止`);
            this.persist();
            this.renderUI();
          } else if (res.action === 'out_of_lamps') {
            this.showToast('ランプを使い切ったためオート停止');
            this.persist();
            this.renderUI();
          } else if (res.action === 'auto_sold') {
            this.renderTopBar();
            this.renderMissionBar();
            this.updateLampLiveWidgets();
            this.spawnLampFloat(
              `+${formatNumber(res.sellResult.goldGained)}G / +${res.sellResult.expGained}EXP`,
              true,
            );
          }
        }
      }

      if (this.canvasEl) {
        renderBattleCanvas(this.canvasEl, this.state, this.elapsedSec);
      }

      this.uiRefreshAccum += dt;
      if (this.uiRefreshAccum >= 0.25) {
        this.uiRefreshAccum = 0;
        this.renderTopBar();
        this.renderHud();
        this.renderSkillBar();
        this.renderMissionBar();
        this.renderBottomNav();
        this.updateLampLiveWidgets();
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
    this.renderSkillBar();
    this.renderMissionBar();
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
    const job = getJobDefinition(this.state.jobId);
    const reqExp = expRequiredForLevel(this.state.playerLevel);
    const expPct = Math.min(100, Math.round((this.state.playerExp / reqExp) * 100));
    expFill.style.width = `${expPct}%`;

    const heroAsset = ASSET_MANIFEST[getHeroAssetId(job.branch)];
    if (topBar.dataset.heroSrc !== heroAsset.src) {
      topBar.dataset.heroSrc = heroAsset.src;
      topBar.innerHTML = `
        <div class="player-badge">
          <div class="hero-avatar-frame">
            <img
              class="hero-avatar-img"
              src="${heroAsset.src}"
              alt="${escapeHtml(job.name)}"
              data-testid="hero-avatar-img"
            />
            <span class="lv-pill" data-testid="player-level">Lv.${this.state.playerLevel}</span>
          </div>
          <div class="power-block">
            <span class="power-label" data-role="top-job-label">${escapeHtml(job.name)} · 総合戦力</span>
            <span class="power-ribbon">
              ${renderActionSvg('sword', 12)}
              <span class="power-value" data-testid="player-power">${formatNumber(stats.power)}</span>
            </span>
          </div>
        </div>
        <div class="currency-row">
          <span class="curr-chip gold" data-testid="gold-value">${renderCurrencySvg('gold', 15)}<span data-role="gold-num">${formatNumber(this.state.gold)}</span></span>
          <span class="curr-chip gem" data-testid="gem-value">${renderCurrencySvg('gem', 15)}<span data-role="gem-num">${formatNumber(this.state.gems)}</span></span>
        </div>
      `;
      return;
    }

    const lvEl = topBar.querySelector<HTMLElement>('[data-testid="player-level"]');
    if (lvEl) lvEl.textContent = `Lv.${this.state.playerLevel}`;
    const jobEl = topBar.querySelector<HTMLElement>('[data-role="top-job-label"]');
    if (jobEl) jobEl.textContent = `${job.name} · 総合戦力`;
    const pwrEl = topBar.querySelector<HTMLElement>('[data-testid="player-power"]');
    if (pwrEl) pwrEl.textContent = formatNumber(stats.power);
    const goldEl = topBar.querySelector<HTMLElement>('[data-role="gold-num"]');
    if (goldEl) goldEl.textContent = formatNumber(this.state.gold);
    const gemEl = topBar.querySelector<HTMLElement>('[data-role="gem-num"]');
    if (gemEl) gemEl.textContent = formatNumber(this.state.gems);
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
        : `W${c.wave}/${WAVES_PER_STAGE}`;

    hud.innerHTML = `
      <span class="stage-pill" data-testid="stage-label">ステージ ${stageStr} · ${phaseLabel}</span>
      ${
        !c.isBossFight
          ? `<button class="boss-btn" data-action="challenge-boss" data-testid="boss-btn">${renderActionSvg('sword', 13)} ボス挑戦</button>`
          : ''
      }
    `;
  }

  private renderSkillBar(): void {
    const wrap = this.root.querySelector<HTMLElement>('#skill-bar-wrap');
    if (!wrap) return;

    const stats = calcPlayerStats(this.state);
    const slotsHtml = [0, 1, 2, 3, 4]
      .map((i) => {
        const sid = this.state.skills.equippedIds[i];
        if (!sid) {
          return `<button class="skill-slot-btn empty" disabled data-testid="skill-slot-${i}"><span style="font-size:10px; color:#a899bd">空</span></button>`;
        }
        const def = SKILL_MAP[sid];
        const owned = this.state.skills.owned[sid];
        if (!def || !owned) {
          return `<button class="skill-slot-btn empty" disabled></button>`;
        }
        const rMeta = RARITY_META[def.rarity];
        const cd = this.state.combat.skillCooldowns[i] ?? 0;
        const maxCd = Math.max(2.0, def.cooldownSec * (1 - stats.skillCdReduction));
        const pct = cd > 0 ? Math.min(100, Math.round((cd / maxCd) * 100)) : 0;
        const ready = cd <= 0.001;

        return `
          <button
            class="skill-slot-btn ${ready ? 'ready' : 'on-cd'}"
            style="border-color:${rMeta.color}; background:${rMeta.bgColor}"
            data-action="cast-skill-slot"
            data-slot="${i}"
            data-testid="skill-slot-${i}"
          >
            <span class="skill-slot-icon">${renderSkillSvg(def.effectKind, 22)}</span>
            <span class="skill-slot-lv">Lv.${owned.level}</span>
            ${pct > 0 ? `<span class="skill-cd-mask" style="height:${pct}%"></span>` : ''}
            ${cd > 0.05 ? `<span class="skill-cd-text">${cd.toFixed(1)}s</span>` : ''}
          </button>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <div class="skill-bar" data-testid="active-skill-bar">
        <button
          class="skill-auto-btn ${this.state.skills.autoCast ? 'on' : ''}"
          data-action="toggle-skill-auto"
          data-testid="skill-auto-btn"
        >
          <span>技能</span>
          <span>${this.state.skills.autoCast ? 'AUTO' : '手動'}</span>
        </button>
        ${slotsHtml}
      </div>
    `;
  }

  private renderMissionBar(): void {
    const wrap = this.root.querySelector<HTMLElement>('#mission-bar-wrap');
    if (!wrap) return;
    const m = getCurrentMissionStatus(this.state);
    const def = m.definition;

    wrap.innerHTML = `
      <button
        class="mission-bar ${m.claimable ? 'claimable' : ''}"
        data-action="claim-mission"
        data-testid="mission-bar"
      >
        <div class="mission-left">
          <span class="mission-tag">${m.claimable ? '受取' : `任務#${def.index + 1}`}</span>
          <span class="mission-text">${escapeHtml(def.title)} (${m.current}/${m.target})</span>
        </div>
        <div class="mission-right">
          <span style="display:inline-flex; align-items:center; gap:2px">${renderCurrencySvg('lamp', 13)}${def.rewardLamps}</span>
          <span style="display:inline-flex; align-items:center; gap:2px">${renderCurrencySvg('gem', 13)}${def.rewardGems}</span>
        </div>
      </button>
    `;
  }

  private updateLampLiveWidgets(): void {
    const badge = this.root.querySelector<HTMLElement>('[data-testid="lamp-count"]');
    if (badge) {
      badge.innerHTML = `${renderCurrencySvg('lamp', 14)}<span>残 ${formatNumber(this.state.lamps)}</span>`;
    }
    const rubBtn = this.root.querySelector<HTMLButtonElement>('[data-testid="rub-lamp-btn"]');
    if (rubBtn) {
      rubBtn.disabled = this.state.lamps <= 0;
    }
    const lvBtn = this.root.querySelector<HTMLElement>('[data-testid="lamp-lv-btn"]');
    if (lvBtn) {
      const nextCost = getEffectiveLampUpgradeCost(this.state);
      const canUpgrade = nextCost !== null && this.state.gold >= nextCost;
      lvBtn.classList.toggle('ready', canUpgrade);
      const tag = lvBtn.querySelector<HTMLElement>('[data-role="lamp-lv-tag"]');
      if (tag) {
        tag.textContent = nextCost === null ? 'MAX' : canUpgrade ? '▲強化可' : '確率/強化';
        tag.style.color = canUpgrade ? '#fef08a' : '#cbbdd9';
      }
    }
    const autoLog = this.root.querySelector<HTMLElement>('[data-testid="auto-log-strip"]');
    if (autoLog) {
      if (this.state.autoLamp.enabled || this.autoSession.soldCount > 0) {
        autoLog.innerHTML = `
          <span>${this.state.autoLamp.enabled ? 'オート開封中' : '自動売却ログ'}: ${this.autoSession.soldCount}個</span>
          <span style="color:#fde68a">+${formatNumber(this.autoSession.goldGained)}G / +${formatNumber(this.autoSession.expGained)}EXP</span>
        `;
      } else {
        autoLog.innerHTML = `
          <span>累計開封: ${formatNumber(this.state.totalLampsOpened)}回</span>
          <span style="display:inline-flex; align-items:center; gap:4px">討伐 ${formatNumber(this.state.combat.killsTotal)} · ${renderCurrencySvg('ore', 12)}${formatNumber(this.state.research.ore)}</span>
        `;
      }
    }
  }

  private renderMainContent(): void {
    const main = this.root.querySelector<HTMLElement>('#main-content');
    if (!main) return;

    if (this.activeTab === 'equip') {
      const nextCost = getEffectiveLampUpgradeCost(this.state);
      const canUpgrade = nextCost !== null && this.state.gold >= nextCost;

      const slotsHtml = EQUIPMENT_SLOTS.map((slot) => {
        const item = this.state.equipped[slot];
        const slotMeta = SLOT_META[slot];
        if (!item) {
          return `
            <button class="slot-card" data-action="inspect-slot" data-slot="${slot}" data-testid="slot-${slot}">
              <span class="slot-rarity" style="color:#a899bd">未装備</span>
              <span class="slot-icon">${renderSlotSvg(slot, 24)}</span>
              <span class="slot-meta">${slotMeta.label}</span>
            </button>
          `;
        }
        const rMeta = RARITY_META[item.rarity];
        const isShimmer = rarityRank(item.rarity) >= 5;
        return `
          <button
            class="slot-card ${isShimmer ? 'shimmer-card' : ''}"
            data-action="inspect-slot"
            data-slot="${slot}"
            data-testid="slot-${slot}"
            style="border-color:${rMeta.color}; background:${rMeta.bgColor}"
          >
            <span class="slot-rarity" style="color:${rMeta.color}">${rMeta.label}</span>
            <span class="slot-icon">${renderSlotSvg(slot, 24)}</span>
            <span class="slot-meta">Lv.${item.level}</span>
          </button>
        `;
      }).join('');

      const autoRunning = this.state.autoLamp.enabled;
      const filterCount = this.state.lampFilter.excludedSubStats.length;

      main.innerHTML = `
        <div class="equip-screen-layout">
          <div class="slots-grid" data-testid="slots-grid">${slotsHtml}</div>
          <section class="lamp-zone">
            <div class="lamp-controls-top">
              <button
                class="lamp-lv-btn ${canUpgrade ? 'ready' : ''}"
                data-action="open-lamp-modal"
                data-testid="lamp-lv-btn"
              >
                <span>ランプ Lv.${this.state.lampLevel}</span>
                <span data-role="lamp-lv-tag" style="color:${canUpgrade ? '#fef08a' : '#cbbdd9'}">${
                  nextCost === null ? 'MAX' : canUpgrade ? '▲強化可' : '確率/強化'
                }</span>
              </button>
              <span class="lamp-count-badge" data-testid="lamp-count">${renderCurrencySvg('lamp', 14)}<span>残 ${formatNumber(this.state.lamps)}</span></span>
            </div>

            <div class="lamp-action-deck">
              <button
                class="lamp-side-btn ${autoRunning ? 'running' : 'auto-idle'}"
                data-action="toggle-auto-lamp"
                data-testid="auto-lamp-toggle-btn"
                ${!autoRunning && this.state.lamps <= 0 ? 'disabled' : ''}
              >
                <span>${renderActionSvg(autoRunning ? 'stop' : 'play', 18)}</span>
                <span>${autoRunning ? '停止' : 'オート'}</span>
              </button>

              <button
                class="lamp-rub-btn"
                data-action="rub-lamp"
                data-testid="rub-lamp-btn"
                ${this.state.lamps <= 0 ? 'disabled' : ''}
              >
                <img
                  class="lamp-hero-img"
                  src="${ASSET_MANIFEST.lamp_magic.src}"
                  alt="魔法のランプ"
                  data-testid="lamp-hero-img"
                />
                <span class="lamp-rub-text">ランプを磨く</span>
              </button>

              <button
                class="lamp-side-btn"
                data-action="open-auto-modal"
                data-testid="auto-lamp-config-btn"
              >
                <span>${renderActionSvg('gear', 18)}</span>
                <span>条件${filterCount > 0 ? `(除${filterCount})` : ''}</span>
              </button>
            </div>

            <div class="auto-log-strip" data-testid="auto-log-strip"></div>
            <div class="lamp-float-layer" data-role="lamp-float-layer"></div>
          </section>
        </div>
      `;
      this.updateLampLiveWidgets();
      return;
    }

    if (this.activeTab === 'gacha') {
      const banner = this.gachaBanner;
      const isSkill = banner === 'skill';
      const sys = isSkill ? this.state.skills : this.state.companions;
      const stats = calcPlayerStats(this.state);
      const maxLv = getMaxGachaLevel(banner);
      const nextReq = getNextGachaLevelRequiredPulls(banner, sys.gacha.level);
      const pct = nextReq ? Math.min(100, Math.round((sys.gacha.pullsInLevel / nextReq) * 100)) : 100;
      const gachaEntry = getGachaLevelEntry(banner, sys.gacha.level);
      const pityRemain =
        gachaEntry.urPityPulls !== null
          ? Math.max(0, gachaEntry.urPityPulls - sys.gacha.urPityCount)
          : null;

      const formatCostLabel = (count: GachaPullCount) => {
        const c = getGachaPullCost(this.state, banner, count);
        if (c.ticketsUsed > 0 && c.gemsUsed > 0) {
          return `<span style="display:inline-flex;align-items:center;gap:2px">${renderCurrencySvg('ticket', 12)}${c.ticketsUsed}+${renderCurrencySvg('gem', 12)}${c.gemsUsed}</span>`;
        }
        if (c.ticketsUsed > 0) {
          return `<span style="display:inline-flex;align-items:center;gap:2px">${renderCurrencySvg('ticket', 12)}${c.ticketsUsed}枚</span>`;
        }
        return `<span style="display:inline-flex;align-items:center;gap:2px">${renderCurrencySvg('gem', 12)}${c.gemsUsed}</span>`;
      };

      const renderItemVisual = (id: string, thumbSize: 'sm' | 'md') => {
        if (isSkill) {
          const def = SKILL_MAP[id];
          return def ? renderSkillSvg(def.effectKind, thumbSize === 'sm' ? 22 : 26) : '';
        }
        const assetId = getCompanionAssetId(id);
        const cls = thumbSize === 'sm' ? 'equipped-thumb-img' : 'coll-thumb-img';
        return `<img class="${cls}" src="${ASSET_MANIFEST[assetId].src}" alt="${escapeHtml(COMPANION_MAP[id]?.name ?? id)}" data-pal-asset="${assetId}" />`;
      };

      // 編成中5枠スロットからも詳細インスペクト可能
      const equippedStrip = [0, 1, 2, 3, 4]
        .map((i) => {
          const id = sys.equippedIds[i];
          if (!id) {
            return `<div class="equipped-mini"><span style="color:#a899bd">枠${i + 1}</span></div>`;
          }
          const def = isSkill ? SKILL_MAP[id] : COMPANION_MAP[id];
          const owned = sys.owned[id];
          if (!def || !owned) return `<div class="equipped-mini">-</div>`;
          const rMeta = RARITY_META[def.rarity];
          return `
            <button
              class="equipped-mini"
              style="border-color:${rMeta.color}; background:${rMeta.bgColor}; color:#fff; cursor:pointer"
              data-action="inspect-collection"
              data-banner="${banner}"
              data-id="${id}"
              data-testid="equipped-${banner}-${i}"
            >
              ${renderItemVisual(id, 'sm')}
              <span style="font-size:9px; color:${rMeta.color}; font-weight:900">Lv.${owned.level}</span>
            </button>
          `;
        })
        .join('');

      const listDefs = isSkill ? SKILLS : COMPANIONS;
      const collGrid = listDefs
        .map((def) => {
          const owned = sys.owned[def.id];
          const rMeta = RARITY_META[def.rarity];
          const isEq = sys.equippedIds.includes(def.id);
          const isHigh = rarityRank(def.rarity) >= 5;
          if (!owned) {
            return `
              <button
                class="coll-card locked"
                style="border-color:${rMeta.color}"
                data-action="inspect-collection"
                data-banner="${banner}"
                data-id="${def.id}"
                data-testid="coll-${def.id}"
              >
                <span style="color:${rMeta.color}; font-weight:900">${rMeta.label}</span>
                ${renderItemVisual(def.id, 'md')}
                <span style="text-align:center; line-height:1.1">${escapeHtml(def.name)}</span>
              </button>
            `;
          }
          const reqShards = shardsRequiredForUpgrade(owned.level);
          const readyUp = owned.shards >= reqShards;
          return `
            <button
              class="coll-card ${isEq ? 'equipped' : ''} ${isHigh ? 'shimmer-card' : ''}"
              style="border-color:${rMeta.color}; background:${rMeta.bgColor}"
              data-action="inspect-collection"
              data-banner="${banner}"
              data-id="${def.id}"
              data-testid="coll-${def.id}"
            >
              ${isEq ? '<span class="coll-eq-badge">編成</span>' : ''}
              <span style="color:${rMeta.color}; font-weight:900">${rMeta.label} Lv.${owned.level}</span>
              ${renderItemVisual(def.id, 'md')}
              <span style="text-align:center; line-height:1.1">${escapeHtml(def.name)}</span>
              <span style="color:${readyUp ? '#fde047' : '#e2d7f0'}">${owned.shards}/${reqShards}</span>
            </button>
          `;
        })
        .join('');

      const canUpgradeAny = hasUpgradeableCollection(this.state, banner);
      const summonHeroVisual = isSkill
        ? `<div class="gacha-hero-icons">
            ${renderSkillSvg('meteor', 28)}
            ${renderSkillSvg('thunder', 28)}
            ${renderSkillSvg('freeze_stun', 26)}
          </div>`
        : `<div class="gacha-hero-icons">
            <img class="gacha-hero-sprite" src="${ASSET_MANIFEST.pal_chick.src}" alt="ヒヨコ" data-testid="banner-pal-chick" />
            <img class="gacha-hero-sprite" src="${ASSET_MANIFEST.pal_fox.src}" alt="キツネ" data-testid="banner-pal-fox" />
            <img class="gacha-hero-sprite" src="${ASSET_MANIFEST.pal_bear.src}" alt="クマ" data-testid="banner-pal-bear" />
            <img class="gacha-hero-sprite" src="${ASSET_MANIFEST.pal_dragon.src}" alt="星龍" data-testid="banner-pal-dragon" />
          </div>`;

      main.innerHTML = `
        <div class="subtab-row" data-testid="gacha-panel">
          <button class="subtab-btn ${isSkill ? 'active' : ''}" data-action="gacha-banner" data-banner="skill" data-testid="subtab-skill">
            ${renderNavSvg('gacha', 15)} 技能 (券${this.state.skills.tickets})
          </button>
          <button class="subtab-btn ${!isSkill ? 'active' : ''}" data-action="gacha-banner" data-banner="companion" data-testid="subtab-companion">
            ${renderActionSvg('paw', 15)} 仲間 (券${this.state.companions.tickets})
          </button>
        </div>

        <div class="gacha-card">
          <div class="gacha-summon-hero">
            <div style="z-index:2">
              <div class="gacha-head">${isSkill ? '技能召喚陣' : '仲間召喚陣'} Lv.${sys.gacha.level}/${maxLv}</div>
              <div style="font-size:10px; color:#e9d5ff">${
                pityRemain !== null ? `UR天井まで残 ${pityRemain}回` : 'UR確定天井: Lv13で解禁'
              }</div>
            </div>
            ${summonHeroVisual}
            <button class="close-btn" style="padding:3px 8px; font-size:10px; z-index:2" data-action="open-gacha-rates" data-testid="gacha-rates-btn">確率/天井</button>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div style="display:flex; justify-content:space-between; font-size:10px; color:#cbbdd9">
            <span>次Lvまで: ${nextReq ? `${sys.gacha.pullsInLevel}/${nextReq}回` : 'MAX'}</span>
            <span>所持ボーナス常時有効</span>
          </div>
          <div class="gacha-pull-row">
            <button class="pull-btn" data-action="pull-gacha" data-count="1" data-testid="pull-1-btn" ${!canAffordGachaPull(this.state, banner, 1) ? 'disabled' : ''}>
              <span>1回召喚</span><span>${formatCostLabel(1)}</span>
            </button>
            <button class="pull-btn" data-action="pull-gacha" data-count="15" data-testid="pull-15-btn" ${!canAffordGachaPull(this.state, banner, 15) ? 'disabled' : ''}>
              <span>15連召喚</span><span>${formatCostLabel(15)}</span>
            </button>
            <button class="pull-btn" data-action="pull-gacha" data-count="35" data-testid="pull-35-btn" ${!canAffordGachaPull(this.state, banner, 35) ? 'disabled' : ''}>
              <span>35連召喚</span><span>${formatCostLabel(35)}</span>
            </button>
          </div>
        </div>

        <div class="panel-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px">
            <span class="panel-title">編成5枠（所持効果: ${
              isSkill ? `攻撃 +${stats.ownedSkillAtkPct}%` : `体力 +${stats.ownedCompanionHpPct}%`
            } · タップで詳細）</span>
          </div>
          <div class="equipped-strip">${equippedStrip}</div>
          <div class="action-row">
            <button class="btn btn-primary" style="padding:7px 6px; font-size:11px" data-action="auto-equip-gacha" data-testid="auto-equip-btn">最強自動編成</button>
            <button class="btn ${canUpgradeAny ? 'btn-good' : 'btn-secondary'}" style="padding:7px 6px; font-size:11px" data-action="upgrade-all-gacha" data-testid="upgrade-all-btn" ${!canUpgradeAny ? 'disabled' : ''}>一括強化</button>
          </div>
          <div class="collection-grid">${collGrid}</div>
        </div>
      `;
      return;
    }

    if (this.activeTab === 'dungeons') {
      const regenInterval = getEffectiveKeyRegenSec(this.state);
      const cards = DUNGEONS.map((d) => {
        const prog = this.state.dungeons[d.id];
        const nextFloor = prog.clearedFloor + 1;
        const preview = getDungeonFloorReward(d.id, nextFloor, true);
        const themeClass =
          d.id === 'lamp_thief'
            ? 'theme-lamp'
            : d.id === 'lava_beast'
              ? 'theme-lava'
              : 'theme-vault';
        const emblemHtml =
          d.id === 'lamp_thief'
            ? `<img class="dungeon-emblem-img" src="${ASSET_MANIFEST.lamp_magic.src}" alt="ランプの盗賊" />`
            : d.id === 'lava_beast'
              ? `<img class="dungeon-emblem-img" src="${ASSET_MANIFEST.enemy_boss.src}" alt="溶岩巨獣" />`
              : renderRelicSlotSvg('treasure', 28);
        const rewardHtml =
          d.id === 'lamp_thief'
            ? `<span style="display:inline-flex;align-items:center;gap:4px">${renderCurrencySvg('lamp', 13)}${preview.lamps} / ${renderCurrencySvg('ore', 13)}${preview.ore}</span>`
            : d.id === 'lava_beast'
              ? `<span style="display:inline-flex;align-items:center;gap:4px">${renderCurrencySvg('gem', 13)}${preview.gems} / ${renderCurrencySvg('ticket', 13)}各${preview.skillTickets}</span>`
              : `<span style="display:inline-flex;align-items:center;gap:4px">${renderCurrencySvg('gold', 13)}${formatNumber(preview.gold)} / ${renderCurrencySvg('shard', 13)}${preview.relicShards} / ${renderCurrencySvg('ore', 13)}${preview.ore}</span>`;
        const remainSec =
          prog.keys >= DUNGEON_MAX_KEYS
            ? 0
            : Math.max(0, regenInterval - prog.keyRegenRemainderSec);
        const remainMin = Math.ceil(remainSec / 60);

        return `
          <div class="dungeon-card ${themeClass}" data-testid="dungeon-card-${d.id}">
            <div class="dungeon-head">
              <div class="dungeon-head-left">
                <div class="dungeon-emblem-box">${emblemHtml}</div>
                <div style="min-width:0">
                  <div class="dungeon-title">${escapeHtml(d.name)}（Lv.${prog.clearedFloor}）</div>
                  <div style="font-size:10px; color:#e9d5ff">${escapeHtml(d.description)}</div>
                </div>
              </div>
              <span class="dungeon-key-pill">${renderCurrencySvg('key', 13)} ${prog.keys}/${DUNGEON_MAX_KEYS}</span>
            </div>
            <div class="stat-row">
              <span>次階層 Lv.${nextFloor} 初回報酬</span>
              <span style="color:#fde68a">${rewardHtml}</span>
            </div>
            <div style="font-size:10px; color:#d8cbe8">
              ${prog.keys >= DUNGEON_MAX_KEYS ? '鍵満タン（敗北時は鍵消費なし）' : `次の鍵回復まで約 ${remainMin}分（ボス5体撃破でも+1）`}
            </div>
            <div class="dungeon-actions">
              <button
                class="btn btn-primary"
                style="padding:7px 4px; font-size:11px"
                data-action="challenge-dungeon"
                data-dungeon="${d.id}"
                data-testid="challenge-${d.id}"
                ${prog.keys <= 0 ? 'disabled' : ''}
              >${renderActionSvg('sword', 12)} 挑戦 Lv.${nextFloor}</button>
              <button
                class="btn btn-sell"
                style="padding:7px 4px; font-size:11px"
                data-action="sweep-dungeon"
                data-dungeon="${d.id}"
                data-times="1"
                data-testid="sweep-1-${d.id}"
                ${prog.clearedFloor <= 0 || prog.keys <= 0 ? 'disabled' : ''}
              >掃討x1</button>
              <button
                class="btn btn-good"
                style="padding:7px 4px; font-size:11px"
                data-action="sweep-dungeon"
                data-dungeon="${d.id}"
                data-times="${prog.keys}"
                data-testid="sweep-all-${d.id}"
                ${prog.clearedFloor <= 0 || prog.keys <= 0 ? 'disabled' : ''}
              >全掃討</button>
            </div>
          </div>
        `;
      }).join('');

      main.innerHTML = `<div style="display:flex; flex-direction:column; gap:7px" data-testid="dungeons-panel">${cards}</div>`;
      return;
    }

    if (this.activeTab === 'growth') {
      const subNav = `
        <div class="subtab-row cols-3" data-testid="growth-subtabs">
          <button class="subtab-btn ${this.growthSubTab === 'jobs' ? 'active' : ''}" data-action="growth-subtab" data-subtab="jobs" data-testid="growth-jobs-btn">${renderActionSvg('crown', 14)} 転職</button>
          <button class="subtab-btn ${this.growthSubTab === 'relics' ? 'active' : ''}" data-action="growth-subtab" data-subtab="relics" data-testid="growth-relics-btn">${renderRelicSlotSvg('treasure', 14)} 遺物</button>
          <button class="subtab-btn ${this.growthSubTab === 'research' ? 'active' : ''}" data-action="growth-subtab" data-subtab="research" data-testid="growth-research-btn">${renderActionSvg('flask', 14)} 研究</button>
        </div>
      `;

      if (this.growthSubTab === 'jobs') {
        const currentJob = getJobDefinition(this.state.jobId);
        const tier1Jobs: JobId[] = ['warrior', 'archer', 'mage'];
        const tier2Jobs: JobId[] = [
          'paladin',
          'berserker',
          'sniper',
          'crossbow',
          'thunder_sage',
          'chrono_mage',
        ];
        const tier3Jobs: JobId[] = [
          'holy_aegis',
          'warlord_axe',
          'phantom_sniper',
          'gale_arbalest',
          'storm_archmage',
          'chronos_overlord',
        ];

        const renderJobNode = (id: JobId) => {
          const j = JOBS[id];
          const isCurrent = this.state.jobId === id;
          const evolvable = canEvolveTo(this.state, id);
          const parentName = j.parentId ? JOBS[j.parentId].name : '';
          const branchAsset = ASSET_MANIFEST[getHeroAssetId(j.branch)];
          return `
            <div class="job-node ${isCurrent ? 'current' : ''} ${evolvable ? 'evolvable' : ''}" data-testid="job-node-${id}">
              <div class="job-node-head">
                <img src="${branchAsset.src}" alt="${escapeHtml(j.name)}" style="width:20px;height:20px;object-fit:contain" />
                <span>${escapeHtml(j.name)}</span>
              </div>
              <div class="job-node-desc">${escapeHtml(j.passiveLabel)}</div>
              ${
                isCurrent
                  ? `<button class="job-evolve-btn" disabled>現在職</button>`
                  : evolvable
                    ? `<button class="job-evolve-btn" data-action="evolve-job" data-job="${id}" data-testid="evolve-${id}">進化する</button>`
                    : `<button class="job-evolve-btn" disabled>Lv.${j.unlockLevel} / ${escapeHtml(parentName)}</button>`
              }
            </div>
          `;
        };

        const curJobAsset = ASSET_MANIFEST[getHeroAssetId(currentJob.branch)];
        main.innerHTML = `
          ${subNav}
          <div class="job-current-card" data-testid="jobs-panel">
            <div class="job-current-head">
              <div style="display:flex; align-items:center; gap:8px">
                <div class="dungeon-emblem-box"><img class="dungeon-emblem-img" src="${curJobAsset.src}" alt="${escapeHtml(currentJob.name)}" /></div>
                <div>
                  <div style="font-size:14px; font-weight:900; color:#fef3c7">${escapeHtml(currentJob.name)} (Tier ${currentJob.tier})</div>
                  <div style="font-size:10px; color:#cbbdd9">${escapeHtml(currentJob.summary)}</div>
                </div>
              </div>
              <button
                class="btn btn-secondary"
                style="padding:6px 8px; font-size:10px; white-space:nowrap"
                data-action="respec-job"
                data-testid="respec-job-btn"
                ${!canRespecJob(this.state) ? 'disabled' : ''}
              >
                リセット(${formatNumber(JOB_RESPEC_GOLD_COST)}G)
              </button>
            </div>
            <div class="job-passive-pill">固有効果: ${escapeHtml(currentJob.passiveLabel)}</div>
          </div>

          <div class="job-tier-section">
            <div class="job-tier-heading"><span>1次進化（Lv.15解放）</span><span>3大ビルド系統</span></div>
            <div class="job-grid">${tier1Jobs.map(renderJobNode).join('')}</div>
          </div>

          <div class="job-tier-section">
            <div class="job-tier-heading"><span>2次進化（Lv.35解放）</span><span>各系統2分岐</span></div>
            <div class="job-grid cols-2">${tier2Jobs.map(renderJobNode).join('')}</div>
          </div>

          <div class="job-tier-section">
            <div class="job-tier-heading"><span>3次覚醒（Lv.60解放）</span><span>最終覚醒職</span></div>
            <div class="job-grid cols-2">${tier3Jobs.map(renderJobNode).join('')}</div>
          </div>
        `;
        return;
      }

      if (this.growthSubTab === 'relics') {
        const bonus = calcRelicBonuses(this.state.relics);
        const slotBoxes = RELIC_SLOTS.map((slot) => {
          const rid = this.state.relics.equipped[slot];
          const meta = RELIC_SLOT_LABELS[slot];
          if (!rid || !RELIC_MAP[rid]) {
            return `
              <div class="relic-slot-box">
                <span style="color:#a899bd">${meta.label}</span>
                <span>${renderRelicSlotSvg(slot, 22)}</span>
                <span style="color:#a899bd; font-size:9px">未装着</span>
              </div>
            `;
          }
          const def = RELIC_MAP[rid]!;
          const lv = this.state.relics.levels[rid] ?? 1;
          return `
            <div class="relic-slot-box filled">
              <span style="color:#fde68a; font-weight:800">${meta.label} Lv.${lv}</span>
              <span>${renderRelicSlotSvg(slot, 22)}</span>
              <span style="font-size:9px; white-space:nowrap">${escapeHtml(def.name)}</span>
            </div>
          `;
        }).join('');

        const relicList = RELICS.map((def) => {
          const lv = this.state.relics.levels[def.id] ?? 0;
          const isEq = this.state.relics.equipped[def.slot] === def.id;
          const cost = getRelicUpgradeShardCost(def, lv);
          const canPay = cost !== null && this.state.relics.shards >= cost;
          const slotLabel = RELIC_SLOT_LABELS[def.slot].label;
          const statName =
            def.ownedStatKind === 'atk' ? '攻撃' : def.ownedStatKind === 'hp' ? '体力' : '防御';

          return `
            <div class="relic-row-card ${isEq ? 'equipped' : ''}" data-testid="relic-${def.id}">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px">
                <span style="font-size:12px; font-weight:800; display:inline-flex; align-items:center; gap:5px">${renderRelicSlotSvg(def.slot, 18)} [${slotLabel}] ${escapeHtml(def.name)} ${lv > 0 ? `Lv.${lv}/${RELIC_MAX_LEVEL}` : '(未解放)'}</span>
                <span style="font-size:10px; color:#93c5fd">所持: ${statName}+${def.ownedStatBasePct}%~</span>
              </div>
              <div style="font-size:10px; color:#fde68a">装着効果: ${escapeHtml(def.equipEffectLabel)}</div>
              <div class="action-row">
                <button
                  class="btn ${canPay ? 'btn-good' : 'btn-secondary'}"
                  style="padding:6px 4px; font-size:11px; display:inline-flex; align-items:center; justify-content:center; gap:3px"
                  data-action="unlock-upgrade-relic"
                  data-relic="${def.id}"
                  data-testid="relic-upgrade-${def.id}"
                  ${!canPay ? 'disabled' : ''}
                >${cost === null ? 'MAX' : `${lv === 0 ? '解放' : '強化'} (${renderCurrencySvg('shard', 12)}${cost})`}</button>
                <button
                  class="btn ${isEq ? 'btn-sell' : 'btn-primary'}"
                  style="padding:6px 4px; font-size:11px"
                  data-action="equip-relic"
                  data-relic="${def.id}"
                  data-testid="relic-equip-${def.id}"
                  ${lv <= 0 ? 'disabled' : ''}
                >${isEq ? '装着中（外す）' : '装着する'}</button>
              </div>
            </div>
          `;
        }).join('');

        main.innerHTML = `
          ${subNav}
          <div class="panel-card" data-testid="relics-panel">
            <div style="display:flex; justify-content:space-between; align-items:center">
              <h2 class="panel-title">遺物 6部位（所持効果: 攻+${bonus.ownedAtkPct}% / 体+${bonus.ownedHpPct}%）</h2>
              <span class="dungeon-key-pill" data-testid="relic-shards-badge">${renderCurrencySvg('shard', 13)} 欠片 ${formatNumber(this.state.relics.shards)}</span>
            </div>
            <div class="relic-slots-grid">${slotBoxes}</div>
            <div class="relic-list">${relicList}</div>
          </div>
        `;
        return;
      }

      // 研究ツリーサブタブ
      const resFx = calcResearchBonuses(this.state.research);
      const researchCards = RESEARCH_NODES.map((node) => {
        const lv = this.state.research.levels[node.id] ?? 0;
        const lvPct = Math.min(100, Math.round((lv / node.maxLevel) * 100));
        const cost = getResearchUpgradeCost(node.id, lv);
        const canAfford =
          cost !== null && this.state.gold >= cost.gold && this.state.research.ore >= cost.ore;

        return `
          <div class="research-card ${canAfford ? 'affordable' : ''}" data-testid="research-${node.id}">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:800; gap:4px">
              <span style="display:inline-flex; align-items:center; gap:4px">${renderResearchSvg(node.id, 16)} ${escapeHtml(node.name)}</span>
              <span style="color:#93c5fd; white-space:nowrap">Lv.${lv}/${node.maxLevel}</span>
            </div>
            <div class="research-progress-track">
              <div class="research-progress-fill" style="width:${lvPct}%"></div>
            </div>
            <div style="color:#cbbdd9; line-height:1.25">${escapeHtml(node.effectSummary)}</div>
            <div style="color:#fde68a; font-weight:700">
              現在効果: ${(lv * node.perLevelPct).toFixed(node.perLevelPct < 1 ? 1 : 0)}%
            </div>
            <button
              class="btn ${canAfford ? 'btn-primary' : 'btn-secondary'}"
              style="padding:6px 4px; font-size:10px; margin-top:auto"
              data-action="upgrade-research"
              data-node="${node.id}"
              data-testid="research-up-${node.id}"
              ${!canAfford ? 'disabled' : ''}
            >${cost === null ? 'MAX' : `研究 (${formatNumber(cost.gold)}G / 鉱石${cost.ore})`}</button>
          </div>
        `;
      }).join('');

      main.innerHTML = `
        ${subNav}
        <div class="panel-card" data-testid="research-panel">
          <div style="display:flex; justify-content:space-between; align-items:center">
            <h2 class="panel-title">研究ツリー（恒常インフレ）</h2>
            <span class="dungeon-key-pill" data-testid="ore-badge">${renderCurrencySvg('ore', 13)} 鉱石 ${formatNumber(this.state.research.ore)}</span>
          </div>
          <div class="stat-grid">
            <div class="stat-row"><span>ランプ割引</span><span class="diff-up">-${Math.round(resFx.lampDiscountRate * 100)}%</span></div>
            <div class="stat-row"><span>放置効率</span><span class="diff-up">+${Math.round(resFx.offlineBoostRate * 100)}%</span></div>
            <div class="stat-row"><span>鍵回復短縮</span><span class="diff-up">-${Math.round(resFx.keyRegenSpeedRate * 100)}%</span></div>
            <div class="stat-row"><span>戦闘金貨UP</span><span class="diff-up">+${Math.round(resFx.goldBoostRate * 100)}%</span></div>
          </div>
          <div class="research-grid">${researchCards}</div>
        </div>
      `;
      return;
    }

    // detail タブ（能力・確率 / 設定・バックアップ）
    const isStats = this.detailSubTab === 'stats';
    const subNav = `
      <div class="subtab-row">
        <button class="subtab-btn ${isStats ? 'active' : ''}" data-action="detail-subtab" data-subtab="stats" data-testid="detail-stats-btn">${renderNavSvg('detail', 14)} 能力・確率</button>
        <button class="subtab-btn ${!isStats ? 'active' : ''}" data-action="detail-subtab" data-subtab="settings" data-testid="detail-settings-btn">${renderActionSvg('gear', 14)} 設定・バックアップ</button>
      </div>
    `;

    if (isStats) {
      const stats = calcPlayerStats(this.state);
      const job = getJobDefinition(this.state.jobId);
      const reqExp = expRequiredForLevel(this.state.playerLevel);
      const entry = getLampLevelEntry(this.state.lampLevel);
      const rateChips = EQUIPMENT_RARITY_ORDER.map((r) => {
        const rate = entry.rates[r] ?? 0;
        const meta = RARITY_META[r];
        return `
          <div class="rate-chip" style="border:1px solid ${rate > 0 ? meta.color : '#334155'}; opacity:${rate > 0 ? 1 : 0.45}">
            <div class="rate-chip-top">
              <span style="color:${meta.color}">${meta.label}</span>
              <span>${rate.toFixed(3)}%</span>
            </div>
          </div>
        `;
      }).join('');

      main.innerHTML = `
        ${subNav}
        <div class="panel-card">
          <h2 class="panel-title">基礎ステータス（${job.icon} ${escapeHtml(job.name)}）</h2>
          <div class="stat-grid">
            <div class="stat-row"><span>体力</span><span>${formatNumber(stats.maxHp)}</span></div>
            <div class="stat-row"><span>攻撃力</span><span>${formatNumber(stats.atk)}</span></div>
            <div class="stat-row"><span>防御力</span><span>${formatNumber(stats.def)}</span></div>
            <div class="stat-row"><span>攻撃速度</span><span>${stats.aspd.toFixed(2)}/s</span></div>
            <div class="stat-row"><span>被ダメ軽減</span><span>${Math.round(stats.damageReduction * 100)}%</span></div>
            <div class="stat-row"><span>スキルCT短縮</span><span>-${Math.round(stats.skillCdReduction * 100)}%</span></div>
            <div class="stat-row"><span>ボス特効</span><span class="diff-up">+${Math.round((stats.bossDmgMult - 1) * 100)}%</span></div>
            <div class="stat-row"><span>金貨獲得倍率</span><span class="diff-up">${Math.round(stats.goldGainMult * 100)}%</span></div>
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
        <div class="panel-card">
          <h2 class="panel-title">現在のランプ Lv.${this.state.lampLevel} 排出確率（本家準拠）</h2>
          <div class="rate-table">${rateChips}</div>
        </div>
      `;
      return;
    }

    main.innerHTML = `
      ${subNav}
      <div class="panel-card" data-testid="settings-panel">
        <h2 class="panel-title">オーディオ ＆ システム（f-l v0.5.0）</h2>
        <label class="form-row">
          <span>オフライン合成効果音（WebAudio SE）</span>
          <input
            type="checkbox"
            data-action="toggle-sfx"
            data-testid="sfx-toggle"
            ${this.state.settings.sfxEnabled ? 'checked' : ''}
          />
        </label>
        <div class="action-row">
          <button class="btn btn-primary" data-action="manual-save" data-testid="manual-save-btn">手動セーブ</button>
          <button class="btn btn-danger" data-action="reset-save" data-testid="reset-save-btn">データ初期化</button>
        </div>
      </div>

      <div class="panel-card" data-testid="backup-panel">
        <h2 class="panel-title">LiveContainer セーブJSONバックアップ ＆ 復元</h2>
        <div class="lamp-sub-note" style="text-align:left">
          IPA更新・機種変更時にセーブJSONをコピー保管し、貼り付けて安全に復元できます（不正JSONは自動拒否されます）。
        </div>
        <textarea
          class="backup-textarea"
          data-action="backup-input"
          data-testid="backup-textarea"
          placeholder="ここにセーブJSONを書き出し、または貼り付けて『JSONから復元』をタップ"
        >${escapeHtml(this.backupJsonDraft)}</textarea>
        <div class="action-row">
          <button class="btn btn-primary" data-action="export-save" data-testid="export-save-btn">書き出し＆コピー</button>
          <button class="btn btn-good" data-action="import-save" data-testid="import-save-btn">JSONから復元</button>
        </div>
      </div>
    `;
  }

  private renderBottomNav(): void {
    const nav = this.root.querySelector<HTMLElement>('#bottom-nav');
    if (!nav) return;

    const gachaAlert =
      this.state.skills.tickets > 0 ||
      this.state.companions.tickets > 0 ||
      hasUpgradeableCollection(this.state, 'skill') ||
      hasUpgradeableCollection(this.state, 'companion');
    const dungeonAlert = hasAnyDungeonKeys(this.state);
    const growthAlert =
      hasAvailableJobEvolution(this.state) ||
      hasAffordableRelicAction(this.state) ||
      hasAffordableResearch(this.state);

    const tabs: { id: TabId; label: string; badge?: boolean }[] = [
      { id: 'equip', label: '装備' },
      { id: 'gacha', label: '技能仲間', badge: gachaAlert },
      { id: 'dungeons', label: '試練', badge: dungeonAlert },
      { id: 'growth', label: '育成', badge: growthAlert },
      { id: 'detail', label: '詳細' },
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
        ${t.badge ? '<span class="nav-dot"></span>' : ''}
        <span>${renderNavSvg(t.id, 19)}</span>
        <span>${t.label}</span>
      </button>
    `,
      )
      .join('');
  }

  private renderEquipBox(
    title: string,
    item: EquipmentItem | null,
    diff?: { hpDiff: number; atkDiff: number; defDiff: number; aspdDiff: number },
  ): string {
    if (!item) {
      return `
        <div class="equip-panel">
          <span class="equip-tag">${title}</span>
          <span class="equip-name" style="color:#a899bd">未装備</span>
        </div>
      `;
    }
    const rMeta = RARITY_META[item.rarity];
    const isShimmer = rarityRank(item.rarity) >= 5;
    const inlineBadge = (val: number, float = false) => {
      if (!diff) return '';
      if (float) {
        if (val > 0.0005) return `<span class="equip-diff-badge up">▲+${val.toFixed(2)}</span>`;
        if (val < -0.0005) return `<span class="equip-diff-badge down">▼${val.toFixed(2)}</span>`;
        return '';
      }
      if (val > 0) return `<span class="equip-diff-badge up">▲+${formatNumber(val)}</span>`;
      if (val < 0) return `<span class="equip-diff-badge down">▼-${formatNumber(Math.abs(val))}</span>`;
      return '';
    };
    const subHtml = item.subStats
      .map(
        (s) =>
          `<div class="equip-line"><span>${SUB_STAT_LABELS[s.type]}</span><span style="color:#fde68a">+${s.value.toFixed(1)}%</span></div>`,
      )
      .join('');

    return `
      <div class="equip-panel ${isShimmer ? 'shimmer-card' : ''}" style="border-color:${rMeta.color}; background:${rMeta.bgColor}">
        <span class="equip-tag">${title}</span>
        <div class="compare-medallion" style="border-color:${rMeta.color}">
          ${renderSlotSvg(item.slot, 26)}
        </div>
        <span class="equip-name" style="color:${rMeta.color}; text-align:center">[${rMeta.label}] ${escapeHtml(item.name)}</span>
        <div class="equip-line"><span>Lv / 戦力</span><span>Lv.${item.level} / ${formatNumber(item.power)}</span></div>
        <div class="equip-line"><span>体力</span><span class="equip-val-wrap"><span>${formatNumber(item.hp)}</span>${diff ? inlineBadge(diff.hpDiff) : ''}</span></div>
        <div class="equip-line"><span>攻撃</span><span class="equip-val-wrap"><span>${formatNumber(item.atk)}</span>${diff ? inlineBadge(diff.atkDiff) : ''}</span></div>
        <div class="equip-line"><span>防御</span><span class="equip-val-wrap"><span>${formatNumber(item.def)}</span>${diff ? inlineBadge(diff.defDiff) : ''}</span></div>
        <div class="equip-line"><span>攻速</span><span class="equip-val-wrap"><span>+${item.aspd.toFixed(2)}</span>${diff ? inlineBadge(diff.aspdDiff, true) : ''}</span></div>
        ${subHtml}
      </div>
    `;
  }

  private renderModals(): void {
    const modalRoot = this.root.querySelector<HTMLElement>('#modal-root');
    if (!modalRoot) return;

    // 1. オフライン放置報酬モーダル
    if (this.state.lastOfflineReward) {
      const r = this.state.lastOfflineReward;
      const mins = Math.floor(r.elapsedSeconds / 60);
      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="offline-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${renderCurrencySvg('lamp', 18)} オフライン放置報酬</h3>
            </div>
            <div class="lamp-sub-note" style="text-align:left">離席時間: ${mins}分（最大24時間・研究倍率反映）</div>
            <div class="stat-grid">
              <div class="stat-row"><span>金貨</span><span class="diff-up">+${formatNumber(r.gold)}</span></div>
              <div class="stat-row"><span>ランプ</span><span class="diff-up">+${formatNumber(r.lamps)}</span></div>
              <div class="stat-row"><span>経験値</span><span class="diff-up">+${formatNumber(r.exp)}</span></div>
              <div class="stat-row"><span>鉱石</span><span class="diff-up">+${formatNumber(r.ore)}</span></div>
              <div class="stat-row"><span>試練鍵回復</span><span class="diff-up">+${r.dungeonKeysRestored}本</span></div>
            </div>
            <button class="btn btn-primary" data-action="close-modal" data-testid="offline-ok-btn">受け取る</button>
          </div>
        </div>
      `;
      return;
    }

    // 2. 技能・仲間 詳細インスペクトモーダル
    if (this.inspectedCollection) {
      const { banner, id } = this.inspectedCollection;
      const isSkill = banner === 'skill';
      const sys = isSkill ? this.state.skills : this.state.companions;
      const owned = sys.owned[id];
      const isEq = sys.equippedIds.includes(id);

      if (isSkill) {
        const def = SKILL_MAP[id];
        if (def) {
          const rMeta = RARITY_META[def.rarity];
          const lv = owned?.level ?? 1;
          const power = Number((def.basePower + (lv - 1) * def.powerPerLevel).toFixed(2));
          const reqShards = owned ? shardsRequiredForUpgrade(owned.level) : 0;
          const canUp = Boolean(owned && owned.shards >= reqShards);
          const ownedPct = (def.ownedAtkPct * (1 + (lv - 1) * 0.25)).toFixed(1);
          const powerText =
            def.effectKind === 'heal'
              ? `最大HP ${power}% 回復`
              : def.effectKind === 'atk_buff'
                ? `ATK +${power}% (${def.durationSec}秒)`
                : def.effectKind === 'aspd_buff'
                  ? `攻速 +${power}% (${def.durationSec}秒)`
                  : `ATK × ${power}倍`;

          modalRoot.innerHTML = `
            <div class="modal-backdrop" data-testid="collection-detail-modal">
              <div class="modal-box" style="border-color:${rMeta.color}">
                <div class="modal-header">
                  <h3 class="modal-title" style="color:${rMeta.color}">${renderSkillSvg(def.effectKind, 20)} [${rMeta.label}] ${escapeHtml(def.name)}</h3>
                  <button class="close-btn" data-action="close-modal">閉じる</button>
                </div>
                <div style="font-size:11px; color:#e2d7f0">${escapeHtml(def.description)}</div>
                <div class="stat-grid">
                  <div class="stat-row"><span>状態</span><span>${owned ? `Lv.${owned.level}` : '未所持'}</span></div>
                  <div class="stat-row"><span>クールダウン</span><span>${def.cooldownSec}秒</span></div>
                  <div class="stat-row"><span>効果威力</span><span style="color:#fde68a">${powerText}</span></div>
                  <div class="stat-row"><span>所持効果</span><span class="diff-up">攻撃 +${ownedPct}%</span></div>
                  ${owned ? `<div class="stat-row"><span>強化欠片</span><span>${owned.shards} / ${reqShards}</span></div>` : ''}
                </div>
                ${
                  owned
                    ? `<div class="action-row">
                        <button class="btn ${isEq ? 'btn-sell' : 'btn-primary'}" data-action="modal-toggle-equip-coll" data-testid="modal-equip-coll-btn">${isEq ? '編成から外す' : '編成する'}</button>
                        <button class="btn ${canUp ? 'btn-good' : 'btn-secondary'}" data-action="modal-upgrade-coll" data-testid="modal-upgrade-coll-btn" ${!canUp ? 'disabled' : ''}>強化する</button>
                      </div>`
                    : `<div class="lamp-sub-note">技能召喚から獲得できます</div>`
                }
              </div>
            </div>
          `;
          return;
        }
      } else {
        const def = COMPANION_MAP[id];
        if (def) {
          const rMeta = RARITY_META[def.rarity];
          const lv = owned?.level ?? 1;
          const reqShards = owned ? shardsRequiredForUpgrade(owned.level) : 0;
          const canUp = Boolean(owned && owned.shards >= reqShards);
          const ownedPct = (def.ownedHpPct * (1 + (lv - 1) * 0.25)).toFixed(1);
          const effRatio = (def.atkRatio * (1 + (lv - 1) * 0.14)).toFixed(2);
          const palSrc = ASSET_MANIFEST[getCompanionAssetId(def.id)].src;

          modalRoot.innerHTML = `
            <div class="modal-backdrop" data-testid="collection-detail-modal">
              <div class="modal-box" style="border-color:${rMeta.color}">
                <div class="modal-header">
                  <h3 class="modal-title" style="color:${rMeta.color}">[${rMeta.label}] ${escapeHtml(def.name)}</h3>
                  <button class="close-btn" data-action="close-modal">閉じる</button>
                </div>
                <div style="display:flex; align-items:center; gap:10px">
                  <div class="compare-medallion" style="margin:0; width:58px; height:58px; border-color:${rMeta.color}">
                    <img class="detail-hero-sprite" src="${palSrc}" alt="${escapeHtml(def.name)}" />
                  </div>
                  <div class="job-passive-pill" style="flex:1">編成固有パッシブ: ${escapeHtml(def.equipPassiveLabel)}</div>
                </div>
                <div class="stat-grid">
                  <div class="stat-row"><span>状態</span><span>${owned ? `Lv.${owned.level}` : '未所持'}</span></div>
                  <div class="stat-row"><span>攻撃速度</span><span>${def.aspd.toFixed(2)}/s</span></div>
                  <div class="stat-row"><span>ATK係数</span><span style="color:#fde68a">×${effRatio}</span></div>
                  <div class="stat-row"><span>所持効果</span><span class="diff-up">体力 +${ownedPct}%</span></div>
                  ${owned ? `<div class="stat-row"><span>強化欠片</span><span>${owned.shards} / ${reqShards}</span></div>` : ''}
                </div>
                ${
                  owned
                    ? `<div class="action-row">
                        <button class="btn ${isEq ? 'btn-sell' : 'btn-primary'}" data-action="modal-toggle-equip-coll" data-testid="modal-equip-coll-btn">${isEq ? '編成から外す' : '編成する'}</button>
                        <button class="btn ${canUp ? 'btn-good' : 'btn-secondary'}" data-action="modal-upgrade-coll" data-testid="modal-upgrade-coll-btn" ${!canUp ? 'disabled' : ''}>強化する</button>
                      </div>`
                    : `<div class="lamp-sub-note">仲間召喚から獲得できます</div>`
                }
              </div>
            </div>
          `;
          return;
        }
      }
    }

    // 3. 試練ダンジョン結果モーダル
    if (this.lastDungeonReport) {
      const rep = this.lastDungeonReport;
      const d = DUNGEONS.find((x) => x.id === rep.dungeonId)!;
      const rw = rep.reward;
      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="dungeon-result-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${renderNavSvg('dungeons', 18)} ${escapeHtml(d.name)} Lv.${rep.floor} ${rep.victory ? '勝利！' : '敗北...'}</h3>
            </div>
            <div class="stat-grid">
              <div class="stat-row"><span>戦闘時間</span><span>${rep.elapsedSec.toFixed(1)}秒</span></div>
              <div class="stat-row"><span>総与ダメージ</span><span>${formatNumber(rep.damageDealt)}</span></div>
              <div class="stat-row"><span>残りHP</span><span>${formatNumber(rep.playerRemainingHp)}</span></div>
              <div class="stat-row"><span>鍵消費</span><span>${rep.victory ? '1本消費' : '0本（敗北返却）'}</span></div>
            </div>
            ${
              rw
                ? `<div class="panel-card" style="padding:8px">
                    <div style="font-size:11px; font-weight:800; color:#fde68a">初回突破ボーナス報酬</div>
                    <div class="stat-grid">
                      ${rw.lamps > 0 ? `<div class="stat-row"><span>ランプ</span><span class="diff-up">+${rw.lamps}</span></div>` : ''}
                      ${rw.gems > 0 ? `<div class="stat-row"><span>ダイヤ</span><span class="diff-up">+${rw.gems}</span></div>` : ''}
                      ${rw.gold > 0 ? `<div class="stat-row"><span>金貨</span><span class="diff-up">+${formatNumber(rw.gold)}</span></div>` : ''}
                      ${rw.skillTickets > 0 ? `<div class="stat-row"><span>技能/仲間券</span><span class="diff-up">+各${rw.skillTickets}</span></div>` : ''}
                      ${rw.relicShards > 0 ? `<div class="stat-row"><span>遺物欠片</span><span class="diff-up">+${rw.relicShards}</span></div>` : ''}
                      ${rw.ore > 0 ? `<div class="stat-row"><span>研究鉱石</span><span class="diff-up">+${rw.ore}</span></div>` : ''}
                    </div>
                  </div>`
                : `<div class="lamp-sub-note" style="text-align:left">装備・技能・仲間・遺物・研究で戦力を強化して再挑戦しよう！</div>`
            }
            <button class="btn btn-primary" data-action="close-modal" data-testid="dungeon-result-ok-btn">閉じる</button>
          </div>
        </div>
      `;
      return;
    }

    // 4. ガチャ結果モーダル（レアリティ枠＋NEW!ゴールドリボン＋LR/UR虹色シマー）
    if (this.lastGachaSummary) {
      const sum = this.lastGachaSummary;
      const isSkill = sum.banner === 'skill';
      const cards = sum.records
        .map((rec) => {
          const def = isSkill ? SKILL_MAP[rec.id] : COMPANION_MAP[rec.id];
          const rMeta = RARITY_META[rec.rarity];
          const rank = rarityRank(rec.rarity);
          const isUltra = rank >= 6;
          const isShimmer = rank >= 4;
          const visualHtml = isSkill
            ? SKILL_MAP[rec.id]
              ? renderSkillSvg(SKILL_MAP[rec.id]!.effectKind, 26)
              : ''
            : `<img class="coll-thumb-img" src="${ASSET_MANIFEST[getCompanionAssetId(rec.id)].src}" alt="${escapeHtml(def?.name ?? rec.id)}" />`;
          return `
            <div class="coll-card ${isShimmer ? 'shimmer-card' : ''} ${isUltra ? 'shimmer-ur' : ''}" style="border-color:${rMeta.color}; background:${rMeta.bgColor}">
              ${rec.triggeredPity ? '<span class="new-ribbon">天井!</span>' : rec.isNew ? '<span class="new-ribbon">NEW!</span>' : ''}
              <span style="color:${rMeta.color}; font-weight:900">${rMeta.label}</span>
              ${visualHtml}
              <span style="text-align:center; line-height:1.1">${escapeHtml(def?.name ?? rec.id)}</span>
            </div>
          `;
        })
        .join('');

      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="gacha-result-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${isSkill ? renderNavSvg('gacha', 18) : renderActionSvg('paw', 18)} ${isSkill ? '技能召喚' : '仲間召喚'} 結果（${sum.records.length}回）</h3>
            </div>
            ${sum.levelsGained > 0 ? `<div class="power-diff-banner diff-up">ガチャLv +${sum.levelsGained} アップ！</div>` : ''}
            <div class="pull-result-grid">${cards}</div>
            <button class="btn btn-primary" data-action="close-modal" data-testid="gacha-result-ok-btn">確認</button>
          </div>
        </div>
      `;
      return;
    }

    // 5. 新装備比較モーダル（金属調エンブレムメダリオン＆行内差分バッジ＆SR以上光条演出）
    if (this.state.pendingEquipment) {
      const pending = this.state.pendingEquipment;
      const current = this.state.equipped[pending.slot] ?? null;
      const cmp = compareEquipment(current, pending);
      const oldMeta = current ? RARITY_META[current.rarity] : null;
      const pendingMeta = RARITY_META[pending.rarity];
      const rareBanner = getRareDropBanner(pending.rarity);
      const glowStyle = rareBanner
        ? `border-color:${pendingMeta.color}; box-shadow:0 0 28px ${pendingMeta.color}66`
        : '';

      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="compare-modal">
          <div class="modal-box ${rareBanner ? 'rare-glow' : ''}" style="${glowStyle}">
            ${
              rareBanner
                ? `<div class="rare-drop-banner" style="background:${rareBanner.bg}">${rareBanner.label}</div>`
                : ''
            }
            <div class="modal-header">
              <h3 class="modal-title">${renderSlotSvg(pending.slot, 20)} 新装備を獲得！</h3>
            </div>
            <div class="power-diff-banner" data-testid="power-diff">
              戦力変化: ${formatDiff(cmp.powerDiff)}
            </div>
            <div class="compare-cols">
              ${this.renderEquipBox('現在の装備', current)}
              ${this.renderEquipBox('新しい装備', pending, cmp)}
            </div>
            <div class="action-row">
              <button class="btn btn-sell" data-action="sell-pending" data-testid="sell-btn">
                売却<br><span style="font-size:10px">+${pendingMeta.sellGold}G / +${pendingMeta.sellExp}EXP</span>
              </button>
              <button class="btn btn-primary" data-action="equip-pending" data-testid="equip-btn">
                装備${oldMeta ? `<br><span style="font-size:10px">旧+${oldMeta.sellGold}G / +${oldMeta.sellExp}EXP</span>` : ''}
              </button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // 6. ガチャ確率＆UR天井モーダル
    if (this.showGachaRatesModal) {
      const banner = this.gachaBanner;
      const isSkill = banner === 'skill';
      const sys = isSkill ? this.state.skills : this.state.companions;
      const entry = getGachaLevelEntry(banner, sys.gacha.level);
      const chips = GACHA_RARITY_ORDER.map((r) => {
        const rate = entry.rates[r] ?? 0;
        const meta = RARITY_META[r];
        return `
          <div class="rate-chip" style="border:1px solid ${rate > 0 ? meta.color : '#334155'}; opacity:${rate > 0 ? 1 : 0.45}">
            <div class="rate-chip-top">
              <span style="color:${meta.color}">${meta.label}</span>
              <span>${rate.toFixed(2)}%</span>
            </div>
          </div>
        `;
      }).join('');

      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="gacha-rates-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${isSkill ? '✨ 技能ガチャ' : '🐾 仲間ガチャ'} Lv.${sys.gacha.level} 確率（本家準拠）</h3>
              <button class="close-btn" data-action="close-modal">閉じる</button>
            </div>
            <div class="rate-table">${chips}</div>
            <div class="stat-row">
              <span>UR確定天井</span>
              <span style="color:#fde68a">${
                entry.urPityPulls !== null
                  ? `残 ${Math.max(0, entry.urPityPulls - sys.gacha.urPityCount)} / ${entry.urPityPulls}回`
                  : 'Lv13(5000) / Lv14(3333) / Lv15(2500)'
              }</span>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // 7. オート開封＆属性除外フィルター設定モーダル
    if (this.showAutoLampModal) {
      const cfg = this.state.autoLamp;
      const unlockedSlots = getUnlockedFilterSlots(this.state.lampLevel);
      const excluded = this.state.lampFilter.excludedSubStats;

      const rarityOpts = EQUIPMENT_RARITY_ORDER.map(
        (r) => `<option value="${r}" ${cfg.minRarity === r ? 'selected' : ''}>${r} 以上で停止</option>`,
      ).join('');

      const desiredChips = SUB_STAT_TYPES.map((s) => {
        const selected = cfg.desiredSubStats.includes(s);
        return `
          <button
            class="toggle-chip ${selected ? 'selected' : ''}"
            data-action="toggle-desired-sub"
            data-stat="${s}"
            data-testid="desired-${s}"
          >${SUB_STAT_LABELS[s]}</button>
        `;
      }).join('');

      const excludeChips = SUB_STAT_TYPES.map((s) => {
        const isEx = excluded.includes(s);
        const disabled = unlockedSlots === 0 || (!isEx && excluded.length >= unlockedSlots);
        return `
          <button
            class="toggle-chip ${isEx ? 'excluded' : ''}"
            data-action="toggle-exclude-sub"
            data-stat="${s}"
            data-testid="exclude-${s}"
            ${disabled ? 'disabled' : ''}
          >${SUB_STAT_LABELS[s]}</button>
        `;
      }).join('');

      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="auto-lamp-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">⚙️ オート開封 ＆ 属性フィルター</h3>
              <button class="close-btn" data-action="close-modal">閉じる</button>
            </div>

            <div class="form-row">
              <span>停止レアリティ</span>
              <select class="select-input" data-action="auto-min-rarity" data-testid="auto-min-rarity-select">
                ${rarityOpts}
              </select>
            </div>

            <label class="form-row">
              <span>戦力が上がる装備で停止</span>
              <input
                type="checkbox"
                data-action="auto-stop-power"
                data-testid="auto-stop-power-checkbox"
                ${cfg.stopOnPowerUp ? 'checked' : ''}
              />
            </label>

            <div>
              <div style="font-size:11px; font-weight:700; margin-bottom:4px; color:#bfdbfe">
                狙いサブOPで停止（いずれかを含むと停止 / 最大4つ）
              </div>
              <div class="chip-grid">${desiredChips}</div>
            </div>

            <div>
              <div style="font-size:11px; font-weight:700; margin-bottom:4px; color:#fca5a5">
                ランプ属性除外フィルター（解放枠: ${excluded.length}/${unlockedSlots}）
              </div>
              <div class="lamp-sub-note" style="text-align:left; margin-bottom:5px">
                本家準拠：ランプ Lv.12 / Lv.20 / Lv.26 で除外枠が1つずつ解放されます。
              </div>
              <div class="chip-grid">${excludeChips}</div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // 8. ランプLvアップモーダル（研究ツリー割引反映）
    if (this.showLampUpgradeModal) {
      const curEntry = getLampLevelEntry(this.state.lampLevel);
      const hasNext = this.state.lampLevel < MAX_LAMP_LEVEL;
      const nextEntry = hasNext ? getLampLevelEntry(this.state.lampLevel + 1) : null;
      const nextCost = getEffectiveLampUpgradeCost(this.state);
      const discountPct = Math.round(calcResearchBonuses(this.state.research).lampDiscountRate * 100);
      const canUpgrade = nextCost !== null && this.state.gold >= nextCost;

      const visibleRarities = EQUIPMENT_RARITY_ORDER.filter(
        (r) => (curEntry.rates[r] ?? 0) > 0 || (nextEntry?.rates[r] ?? 0) > 0,
      );

      const chips = visibleRarities
        .map((r) => {
          const meta = RARITY_META[r];
          const curRate = curEntry.rates[r] ?? 0;
          const nextRate = nextEntry ? (nextEntry.rates[r] ?? 0) : curRate;
          const diff = Number((nextRate - curRate).toFixed(3));
          const isNew = curRate === 0 && nextRate > 0;
          const diffHtml = !hasNext
            ? ''
            : isNew
              ? `<span class="rate-diff-tag"><span class="new-badge">NEW</span> ${nextRate.toFixed(3)}%</span>`
              : diff > 0
                ? `<span class="rate-diff-tag diff-up">▲ +${diff.toFixed(3)}%</span>`
                : diff < 0
                  ? `<span class="rate-diff-tag diff-down">▼ ${diff.toFixed(3)}%</span>`
                  : `<span class="rate-diff-tag diff-flat">±0%</span>`;

          return `
            <div class="rate-chip" style="border:1px solid ${meta.color}; ${isNew ? 'background:rgba(250,204,21,0.14)' : ''}">
              <div class="rate-chip-top">
                <span style="color:${meta.color}">${meta.label}</span>
                <span>${curRate.toFixed(3)}%</span>
              </div>
              ${diffHtml}
            </div>
          `;
        })
        .join('');

      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="lamp-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${renderCurrencySvg('lamp', 18)} ランプ強化（Lv.${this.state.lampLevel} / ${MAX_LAMP_LEVEL}）</h3>
              <button class="close-btn" data-action="close-modal">閉じる</button>
            </div>
            <div class="lamp-sub-note" style="text-align:left">
              ${hasNext ? `現在 Lv.${this.state.lampLevel} → 次 Lv.${this.state.lampLevel + 1} の確率変化（本家準拠）` : '最大レベル到達済み'}
            </div>
            <div class="rate-table">${chips}</div>
            <div class="stat-row">
              <span>次Lv必要金貨${discountPct > 0 ? `（研究-${discountPct}%）` : ''}</span>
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

    // 9. 装備中スロット詳細モーダル
    if (this.inspectedSlot && this.state.equipped[this.inspectedSlot]) {
      const item = this.state.equipped[this.inspectedSlot] as EquipmentItem;
      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="inspect-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">${renderSlotSvg(item.slot, 20)} 装備詳細</h3>
              <button class="close-btn" data-action="close-modal">閉じる</button>
            </div>
            ${this.renderEquipBox('装備中', item)}
          </div>
        </div>
      `;
      return;
    }

    // 10. データ初期化確認モーダル
    if (this.showResetConfirmModal) {
      modalRoot.innerHTML = `
        <div class="modal-backdrop" data-testid="reset-confirm-modal">
          <div class="modal-box">
            <div class="modal-header">
              <h3 class="modal-title">⚠️ データ初期化の確認</h3>
            </div>
            <div class="lamp-sub-note" style="text-align:left">
              現在の進行・装備・技能・仲間・遺物・研究・試練がすべて初期化されます。本当にリセットしますか？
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
