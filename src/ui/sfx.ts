import { rarityRank, type EquipmentRarity } from '../data/rarities';

/**
 * 完全オフライン動作する純粋 WebAudio API 合成SEモジュール。
 * 外部音声ファイルを一切使わず、iOS の自動再生制限に配慮してユーザー操作時に安全初期化する。
 * 非対応ブラウザ／ヘッドレス環境では無害にスキップする。
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
    endFreq?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // ignore audio failures on restricted environments
    }
  }

  /** ランプ磨き音：レアリティが高いほど高音・和音で豪華になる */
  public playLampDrop(rarity: EquipmentRarity): void {
    const rank = rarityRank(rarity);
    const scale = [330, 370, 415, 466, 523, 587, 659, 740, 831, 932, 1046];
    const base = scale[Math.min(rank, scale.length - 1)] ?? 440;
    this.playTone(base, 0.14, 'triangle', 0.12, 0, base * 1.15);
    if (rank >= 4) {
      // SR以上は煌びやかな和音
      this.playTone(base * 1.25, 0.22, 'sine', 0.11, 0.06);
      this.playTone(base * 1.5, 0.3, 'triangle', 0.11, 0.12);
    }
  }

  /** 装備売却のチャリン音 */
  public playSell(): void {
    this.playTone(988, 0.07, 'sine', 0.08, 0);
    this.playTone(1319, 0.11, 'sine', 0.08, 0.05);
  }

  /** 装備装着音 */
  public playEquip(): void {
    this.playTone(260, 0.08, 'triangle', 0.1, 0, 420);
    this.playTone(520, 0.1, 'sine', 0.09, 0.05);
  }

  /** ミッション受取・報酬獲得音 */
  public playReward(): void {
    this.playTone(523, 0.09, 'triangle', 0.1, 0);
    this.playTone(659, 0.09, 'triangle', 0.1, 0.07);
    this.playTone(784, 0.16, 'sine', 0.11, 0.14);
  }

  /** ガチャ召喚音 */
  public playGacha(): void {
    this.playTone(440, 0.08, 'sine', 0.09, 0);
    this.playTone(554, 0.08, 'sine', 0.09, 0.06);
    this.playTone(659, 0.08, 'sine', 0.09, 0.12);
    this.playTone(880, 0.22, 'triangle', 0.11, 0.18);
  }

  /** レベルアップ / 転職 / 遺物解放ファンファーレ */
  public playFanfare(): void {
    this.playTone(523, 0.1, 'triangle', 0.1, 0);
    this.playTone(659, 0.1, 'triangle', 0.1, 0.08);
    this.playTone(784, 0.1, 'triangle', 0.1, 0.16);
    this.playTone(1046, 0.28, 'sine', 0.12, 0.24);
  }
}

export const sfx = new SoundEngine();
