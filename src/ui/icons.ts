import type { EquipmentSlot } from '../core/types';
import type { RelicSlot } from '../data/relics';
import type { ResearchNodeId } from '../data/research';
import type { SkillEffectKind } from '../data/skills';

function wrapSvg(body: string, size = 20, cls = 'rpg-svg'): string {
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

/**
 * 10部位装備の統一デザイン RPG インラインSVGアイコン（外部依存ゼロ）
 */
export function renderSlotSvg(slot: EquipmentSlot, size = 22): string {
  switch (slot) {
    case 'weapon':
      return wrapSvg(
        `<path d="M18.5 3.5L20.5 5.5L11 15L9 13L18.5 3.5Z" fill="#7dd3fc" stroke="#2d1a0e" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M6.5 11.5L12.5 17.5" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/>
         <path d="M8.5 15.5L4.5 19.5" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/>
         <circle cx="4.3" cy="19.7" r="1.6" fill="#fde047" stroke="#2d1a0e" stroke-width="1.2"/>`,
        size,
      );
    case 'head':
      return wrapSvg(
        `<path d="M5 14C5 8.5 8.2 5 12 5C15.8 5 19 8.5 19 14V18H5V14Z" fill="#cbd5e1" stroke="#2d1a0e" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M12 5V16" stroke="#f59e0b" stroke-width="2.2"/>
         <path d="M8.5 14H15.5" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>
         <path d="M10.5 3.5C11.5 2 13.5 2.2 14.5 4" stroke="#f87171" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
    case 'face':
      return wrapSvg(
        `<path d="M5 7C5 5.8 8 4.8 12 4.8C16 4.8 19 5.8 19 7V12.5C19 16.5 15.6 19.5 12 20C8.4 19.5 5 16.5 5 12.5V7Z" fill="#fde68a" stroke="#2d1a0e" stroke-width="1.6"/>
         <circle cx="9.2" cy="11.2" r="1.6" fill="#1e1b4b"/>
         <circle cx="14.8" cy="11.2" r="1.6" fill="#1e1b4b"/>
         <path d="M9.5 15.5C10.8 16.7 13.2 16.7 14.5 15.5" stroke="#9a3412" stroke-width="1.6" stroke-linecap="round"/>`,
        size,
      );
    case 'body':
      return wrapSvg(
        `<path d="M7 5L10 4H14L17 5L20 8L17.5 11.5L16.5 10.5V19.5H7.5V10.5L6.5 11.5L4 8L7 5Z" fill="#60a5fa" stroke="#2d1a0e" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M12 6V19" stroke="#fde047" stroke-width="1.8"/>
         <rect x="9.5" y="9.5" width="5" height="4" rx="1" fill="#fbbf24" stroke="#2d1a0e" stroke-width="1.2"/>`,
        size,
      );
    case 'back':
      return wrapSvg(
        `<path d="M12 6C8.5 5 4.5 7.5 4 12.5C6.5 12.2 8.5 13.2 9.8 15C10.5 12.8 11.2 11 12 10.5C12.8 11 13.5 12.8 14.2 15C15.5 13.2 17.5 12.2 20 12.5C19.5 7.5 15.5 5 12 6Z" fill="#c084fc" stroke="#2d1a0e" stroke-width="1.5" stroke-linejoin="round"/>
         <path d="M12 6L9 19.5H15L12 6Z" fill="#a855f7" stroke="#2d1a0e" stroke-width="1.4" stroke-linejoin="round"/>
         <circle cx="12" cy="7.5" r="1.8" fill="#fde047" stroke="#2d1a0e" stroke-width="1.2"/>`,
        size,
      );
    case 'arm':
      return wrapSvg(
        `<path d="M7 8.5C7 6.5 9 5.5 12 5.5C15 5.5 17.5 7 17.5 9.5V14.5C17.5 17 15.5 19 12.5 19H9C7.5 19 6.5 17.8 6.5 16.2V12.5H8.5V8.5H7Z" fill="#fb923c" stroke="#2d1a0e" stroke-width="1.6" stroke-linejoin="round"/>
         <rect x="8.5" y="13.5" width="7.5" height="2.4" rx="1" fill="#fde047" stroke="#2d1a0e" stroke-width="1.1"/>`,
        size,
      );
    case 'leg':
      return wrapSvg(
        `<path d="M6.5 5H17.5V11L16.5 19.5H13L12 12.5L11 19.5H7.5L6.5 11V5Z" fill="#38bdf8" stroke="#2d1a0e" stroke-width="1.6" stroke-linejoin="round"/>
         <rect x="6.5" y="5" width="11" height="3" fill="#f59e0b" stroke="#2d1a0e" stroke-width="1.3"/>`,
        size,
      );
    case 'foot':
      return wrapSvg(
        `<path d="M7 5H13.5V13.5L18 15C19.2 15.4 19.8 16.5 19.5 17.8C19.2 18.8 18.4 19.3 17.2 19.3H6.5V14L7 5Z" fill="#d97706" stroke="#2d1a0e" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M7 8.5H13.5" stroke="#fde047" stroke-width="2"/>`,
        size,
      );
    case 'neck':
      return wrapSvg(
        `<path d="M6 6.5C6 10.8 8.7 13.5 12 13.5C15.3 13.5 18 10.8 18 6.5" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>
         <polygon points="12,12 15.8,16 12,20.5 8.2,16" fill="#22d3ee" stroke="#2d1a0e" stroke-width="1.5" stroke-linejoin="round"/>
         <circle cx="12" cy="15.5" r="1.1" fill="#e0f2fe"/>`,
        size,
      );
    case 'ring':
      return wrapSvg(
        `<circle cx="12" cy="14" r="5.5" stroke="#fbbf24" stroke-width="2.8" fill="none"/>
         <circle cx="12" cy="14" r="5.5" stroke="#2d1a0e" stroke-width="0.9" fill="none"/>
         <polygon points="12,3.5 15.5,7.2 12,10.5 8.5,7.2" fill="#f472b6" stroke="#2d1a0e" stroke-width="1.4" stroke-linejoin="round"/>`,
        size,
      );
  }
}

/**
 * 技能8効果タイプ別 RPG クレストSVG（スキルバー・召喚カード・詳細モーダル共通）
 */
export function renderSkillSvg(effectKind: SkillEffectKind, size = 22): string {
  switch (effectKind) {
    case 'damage':
      return wrapSvg(
        `<polygon points="12,2.5 14.8,7.6 20.5,6.8 17,11.8 20.8,16.5 15,16.8 12,21.5 9,16.8 3.2,16.5 7,11.8 3.5,6.8 9.2,7.6" fill="#f97316" stroke="#3b1506" stroke-width="1.5" stroke-linejoin="round"/>
         <circle cx="12" cy="12" r="4" fill="#fef08a" stroke="#b45309" stroke-width="1.2"/>`,
        size,
      );
    case 'multihit':
      return wrapSvg(
        `<path d="M5 19L19 5M14.5 5H19V9.5" stroke="#7dd3fc" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
         <path d="M19 19L5 5M9.5 5H5V9.5" stroke="#fde047" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
         <circle cx="12" cy="12" r="2.6" fill="#fffbeb" stroke="#3b1506" stroke-width="1.3"/>`,
        size,
      );
    case 'thunder':
      return wrapSvg(
        `<polygon points="14,2.5 6.5,13 11.8,13 10,21.5 17.8,10.8 12.6,10.8" fill="#fde047" stroke="#1e3a8a" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M13 5.5L9.5 11.5" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>`,
        size,
      );
    case 'meteor':
      return wrapSvg(
        `<path d="M19.5 4.5L12.5 11.5" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/>
         <path d="M15.5 4.5L10.5 9.5M19.5 8.5L14.5 13.5" stroke="#fb923c" stroke-width="2" stroke-linecap="round"/>
         <circle cx="9.5" cy="14.5" r="5.2" fill="#ef4444" stroke="#450a0a" stroke-width="1.6"/>
         <circle cx="8.2" cy="13.2" r="2" fill="#fef08a"/>`,
        size,
      );
    case 'heal':
      return wrapSvg(
        `<path d="M12 20.5C12 20.5 4.5 15.5 4.5 9.6C4.5 6.8 6.7 4.8 9.2 4.8C10.7 4.8 11.6 5.5 12 6.4C12.4 5.5 13.3 4.8 14.8 4.8C17.3 4.8 19.5 6.8 19.5 9.6C19.5 15.5 12 20.5 12 20.5Z" fill="#4ade80" stroke="#14532d" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M12 8.8V15.2M8.8 12H15.2" stroke="#ecfdf5" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
    case 'atk_buff':
      return wrapSvg(
        `<path d="M12 3.5L19 10.5H15V20H9V10.5H5L12 3.5Z" fill="#fb7185" stroke="#4c0519" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M12 6.8V17" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>`,
        size,
      );
    case 'aspd_buff':
      return wrapSvg(
        `<path d="M4 9H15.5C17.5 9 18.8 7.8 18.8 6.2C18.8 4.8 17.5 3.8 16 4.2" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
         <path d="M3.5 13.5H18C19.8 13.5 21 14.7 21 16.3C21 17.8 19.7 19 18 18.6" stroke="#7dd3fc" stroke-width="2.2" stroke-linecap="round"/>
         <path d="M6 17.5H13.5" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
    case 'freeze_stun':
      return wrapSvg(
        `<path d="M12 3V21M3 12H21M5.6 5.6L18.4 18.4M18.4 5.6L5.6 18.4" stroke="#67e8f9" stroke-width="2.1" stroke-linecap="round"/>
         <polygon points="12,8 16,12 12,16 8,12" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="1.4"/>`,
        size,
      );
  }
}

/**
 * 遺物6部位別 RPG エンブレムSVG
 */
export function renderRelicSlotSvg(slot: RelicSlot, size = 22): string {
  switch (slot) {
    case 'mask':
      return wrapSvg(
        `<path d="M5 6.5C5 5 8 4 12 4C16 4 19 5 19 6.5V12.5C19 16.8 15.8 19.8 12 20.5C8.2 19.8 5 16.8 5 12.5V6.5Z" fill="#fb7185" stroke="#3b0712" stroke-width="1.6"/>
         <path d="M7.5 9.5L10.5 11L7.5 12Z M16.5 9.5L13.5 11L16.5 12Z" fill="#fef08a"/>
         <path d="M9 15.5H15" stroke="#3b0712" stroke-width="1.8" stroke-linecap="round"/>`,
        size,
      );
    case 'fossil':
      return wrapSvg(
        `<circle cx="12" cy="12" r="8" fill="#d97706" stroke="#451a03" stroke-width="1.6"/>
         <path d="M12 7C14.8 7 16.8 9 16.8 11.6C16.8 14.2 14.8 16 12.4 16C10.5 16 9.2 14.6 9.2 12.8C9.2 11.2 10.4 10.2 11.8 10.2C13 10.2 13.7 11 13.7 12" stroke="#fef3c7" stroke-width="2.1" stroke-linecap="round"/>`,
        size,
      );
    case 'treasure':
      return wrapSvg(
        `<path d="M7 5H17V10C17 13 14.8 15.2 12 15.2C9.2 15.2 7 13 7 10V5Z" fill="#fbbf24" stroke="#451a03" stroke-width="1.6"/>
         <path d="M7 7H4.5C4.5 10 5.5 11.5 7 11.5M17 7H19.5C19.5 10 18.5 11.5 17 11.5" stroke="#fde047" stroke-width="1.7" stroke-linecap="round"/>
         <path d="M12 15.2V19M8.5 19.5H15.5" stroke="#d97706" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
    case 'book':
      return wrapSvg(
        `<rect x="5" y="4" width="14" height="16" rx="2.5" fill="#8b5cf6" stroke="#2e1065" stroke-width="1.6"/>
         <path d="M8.5 4V20" stroke="#fde047" stroke-width="1.8"/>
         <polygon points="14,9 15.2,11.6 17.8,12 15.8,13.8 16.3,16.4 14,15 11.7,16.4 12.2,13.8 10.2,12 12.8,11.6" fill="#fef08a"/>`,
        size,
      );
    case 'statue':
      return wrapSvg(
        `<path d="M8 20H16L15 11L17 7.5L12 3.5L7 7.5L9 11L8 20Z" fill="#94a3b8" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/>
         <circle cx="12" cy="8.5" r="1.8" fill="#38bdf8"/>
         <path d="M6.5 20H17.5" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
    case 'necklace':
      return wrapSvg(
        `<path d="M6 6.5C6 10.8 8.7 13.5 12 13.5C15.3 13.5 18 10.8 18 6.5" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>
         <polygon points="12,11.5 16,15.8 12,20.5 8,15.8" fill="#c084fc" stroke="#2e1065" stroke-width="1.5" stroke-linejoin="round"/>
         <circle cx="12" cy="15.5" r="1.4" fill="#fef08a"/>`,
        size,
      );
  }
}

/**
 * 研究ツリー8ノード別 RPG エンブレムSVG
 */
export function renderResearchSvg(nodeId: ResearchNodeId, size = 18): string {
  switch (nodeId) {
    case 'res_hp':
      return wrapSvg(
        `<path d="M12 20C12 20 4.5 15.2 4.5 9.5C4.5 6.8 6.7 4.8 9.2 4.8C10.7 4.8 11.6 5.5 12 6.4C12.4 5.5 13.3 4.8 14.8 4.8C17.3 4.8 19.5 6.8 19.5 9.5C19.5 15.2 12 20 12 20Z" fill="#fb7185" stroke="#4c0519" stroke-width="1.6"/>`,
        size,
      );
    case 'res_atk':
      return renderSlotSvg('weapon', size);
    case 'res_def':
      return wrapSvg(
        `<path d="M12 3.5L19 6.5V12.2C19 16.4 15.9 19.3 12 20.5C8.1 19.3 5 16.4 5 12.2V6.5L12 3.5Z" fill="#60a5fa" stroke="#1e3a8a" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M12 6.5V17.5" stroke="#fef08a" stroke-width="1.8"/>`,
        size,
      );
    case 'res_lamp_discount':
      return renderCurrencySvg('lamp', size);
    case 'res_offline_boost':
      return wrapSvg(
        `<path d="M15.5 4.5A7.5 7.5 0 1 0 19.5 16A6 6 0 1 1 15.5 4.5Z" fill="#fde047" stroke="#78350f" stroke-width="1.6" stroke-linejoin="round"/>
         <circle cx="17.5" cy="7" r="1.4" fill="#7dd3fc"/>`,
        size,
      );
    case 'res_key_regen':
      return renderCurrencySvg('key', size);
    case 'res_gold_boost':
      return renderCurrencySvg('gold', size);
    case 'res_substat_boost':
      return wrapSvg(
        `<polygon points="12,2.8 14.6,8.8 21,9.5 16,13.8 17.5,20.2 12,16.8 6.5,20.2 8,13.8 3,9.5 9.4,8.8" fill="#c084fc" stroke="#3b0764" stroke-width="1.5" stroke-linejoin="round"/>
         <circle cx="12" cy="12" r="2.2" fill="#fef08a"/>`,
        size,
      );
  }
}

export type CurrencyIconKind = 'gold' | 'gem' | 'lamp' | 'ore' | 'shard' | 'key' | 'ticket';

export function renderCurrencySvg(kind: CurrencyIconKind, size = 15): string {
  switch (kind) {
    case 'gold':
      return wrapSvg(
        `<circle cx="12" cy="12" r="8.5" fill="#fbbf24" stroke="#78350f" stroke-width="1.8"/>
         <circle cx="12" cy="12" r="5.5" fill="#fde047" stroke="#b45309" stroke-width="1.2"/>
         <path d="M12 8.2V15.8M9.8 10.2H14.2M9.8 13.8H14.2" stroke="#92400e" stroke-width="1.5" stroke-linecap="round"/>`,
        size,
      );
    case 'gem':
      return wrapSvg(
        `<polygon points="12,3 20,9.5 12,21 4,9.5" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1.7" stroke-linejoin="round"/>
         <polygon points="12,3 16,9.5 12,19 8,9.5" fill="#bae6fd" opacity="0.65"/>`,
        size,
      );
    case 'lamp':
      return wrapSvg(
        `<path d="M4 13C4 13 6.5 17 12.5 17C16.5 17 19 14.2 19 12.5C19 11 17 9.5 12.5 9.5C9.5 9.5 7 10.5 4 13Z" fill="#fbbf24" stroke="#78350f" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M10 9.5C10 7.5 11.2 6.5 12.5 6.5C13.8 6.5 15 7.5 15 9.5" fill="#fde047" stroke="#78350f" stroke-width="1.5"/>
         <circle cx="12.5" cy="13.2" r="1.8" fill="#22d3ee"/>
         <path d="M9.5 17L8.5 19.5H16.5L15.5 17" fill="#d97706" stroke="#78350f" stroke-width="1.4"/>`,
        size,
      );
    case 'ore':
      return wrapSvg(
        `<polygon points="6,18 4,11 9.5,5 17,6.5 20,13 15.5,19" fill="#94a3b8" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/>
         <polygon points="9.5,8 14.5,9.5 13,14.5 8.5,13" fill="#38bdf8"/>`,
        size,
      );
    case 'shard':
      return wrapSvg(
        `<polygon points="12,3 18.5,9 15.5,20 8.5,20 5.5,9" fill="#f59e0b" stroke="#78350f" stroke-width="1.6" stroke-linejoin="round"/>
         <polygon points="12,6 15,10 12,17 9,10" fill="#fef08a"/>`,
        size,
      );
    case 'key':
      return wrapSvg(
        `<circle cx="8.5" cy="12" r="4.5" fill="#fde047" stroke="#78350f" stroke-width="1.7"/>
         <circle cx="8.5" cy="12" r="1.6" fill="#78350f"/>
         <path d="M13 12H20.5M17.5 12V15.5M20 12V14.5" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
    case 'ticket':
      return wrapSvg(
        `<rect x="3.5" y="6.5" width="17" height="11" rx="2.5" fill="#f472b6" stroke="#831843" stroke-width="1.6"/>
         <path d="M9 7V17" stroke="#fbcfe8" stroke-width="1.5" stroke-dasharray="2 2"/>
         <polygon points="14.5,9.5 15.3,11.3 17.2,11.5 15.7,12.8 16.2,14.7 14.5,13.7 12.8,14.7 13.3,12.8 11.8,11.5 13.7,11.3" fill="#fef08a"/>`,
        size,
      );
  }
}

export type NavIconKind = 'equip' | 'gacha' | 'dungeons' | 'growth' | 'detail';

export function renderNavSvg(kind: NavIconKind, size = 20): string {
  switch (kind) {
    case 'equip':
      return renderCurrencySvg('lamp', size);
    case 'gacha':
      return wrapSvg(
        `<polygon points="12,2.5 14.6,8.6 21,9.3 16,13.6 17.5,20 12,16.5 6.5,20 8,13.6 3,9.3 9.4,8.6" fill="#c084fc" stroke="#3b0764" stroke-width="1.6" stroke-linejoin="round"/>
         <circle cx="12" cy="11.8" r="2.3" fill="#fef08a"/>`,
        size,
      );
    case 'dungeons':
      return wrapSvg(
        `<path d="M4 19.5V8.5H7.5V11H10V7.5H14V11H16.5V8.5H20V19.5H4Z" fill="#fb923c" stroke="#431407" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M9.8 19.5V14.5C9.8 13.3 10.8 12.5 12 12.5C13.2 12.5 14.2 13.3 14.2 14.5V19.5" fill="#431407"/>`,
        size,
      );
    case 'growth':
      return wrapSvg(
        `<path d="M12 20V10" stroke="#78350f" stroke-width="2.4" stroke-linecap="round"/>
         <path d="M12 11C12 6.5 16 4 20 4.5C19.5 8.8 16.5 11.5 12 11Z" fill="#4ade80" stroke="#14532d" stroke-width="1.5" stroke-linejoin="round"/>
         <path d="M12 13C12 8.8 8 6.5 4 7C4.5 11.2 7.5 13.5 12 13Z" fill="#22c55e" stroke="#14532d" stroke-width="1.5" stroke-linejoin="round"/>`,
        size,
      );
    case 'detail':
      return wrapSvg(
        `<rect x="4" y="4" width="16" height="16" rx="3.5" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1.6"/>
         <path d="M8 15V11.5M12 15V8.5M16 15V10" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
  }
}

export function renderActionSvg(
  kind: 'play' | 'stop' | 'gear' | 'sword' | 'paw' | 'crown' | 'flask',
  size = 16,
): string {
  switch (kind) {
    case 'play':
      return wrapSvg(
        `<polygon points="7,5 19,12 7,19" fill="#fef08a" stroke="#1e3a8a" stroke-width="1.5" stroke-linejoin="round"/>`,
        size,
      );
    case 'stop':
      return wrapSvg(
        `<rect x="6" y="6" width="12" height="12" rx="2.5" fill="#fef2f2" stroke="#7f1d1d" stroke-width="1.5"/>`,
        size,
      );
    case 'gear':
      return wrapSvg(
        `<circle cx="12" cy="12" r="3.4" fill="#fde047" stroke="#451a03" stroke-width="1.6"/>
         <path d="M12 3.5V6M12 18V20.5M3.5 12H6M18 12H20.5M6 6L7.8 7.8M16.2 16.2L18 18M18 6L16.2 7.8M7.8 16.2L6 18" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round"/>`,
        size,
      );
    case 'sword':
      return renderSlotSvg('weapon', size);
    case 'paw':
      return wrapSvg(
        `<ellipse cx="12" cy="15.2" rx="4.4" ry="3.4" fill="#fbbf24" stroke="#451a03" stroke-width="1.5"/>
         <circle cx="7.4" cy="10.6" r="1.9" fill="#fde047" stroke="#451a03" stroke-width="1.3"/>
         <circle cx="10.4" cy="8.2" r="1.9" fill="#fde047" stroke="#451a03" stroke-width="1.3"/>
         <circle cx="13.8" cy="8.2" r="1.9" fill="#fde047" stroke="#451a03" stroke-width="1.3"/>
         <circle cx="16.8" cy="10.6" r="1.9" fill="#fde047" stroke="#451a03" stroke-width="1.3"/>`,
        size,
      );
    case 'crown':
      return wrapSvg(
        `<path d="M4 17L6 7.5L10 11.5L12 5.5L14 11.5L18 7.5L20 17H4Z" fill="#fbbf24" stroke="#451a03" stroke-width="1.6" stroke-linejoin="round"/>
         <rect x="4.5" y="17" width="15" height="2.4" rx="1" fill="#f59e0b" stroke="#451a03" stroke-width="1.2"/>`,
        size,
      );
    case 'flask':
      return wrapSvg(
        `<path d="M9.5 4H14.5M10 4V9L5.5 17.5C5 18.5 5.7 19.6 6.8 19.6H17.2C18.3 19.6 19 18.5 18.5 17.5L14 9V4" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M7.5 15.5H16.5" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>`,
        size,
      );
  }
}
