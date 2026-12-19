# f-l 独立レビューAI 合否判定基準（REVIEW_RUBRIC）

独立レビューAI（Reviewer）は、実装者の会話履歴を見ずに `git diff`・テスト実行結果・Playwright のスクリーンショット画像・`docs/SPEC.md` のみを根拠に以下を厳格に審査する。

## 必須ブロッカー基準（1件でも違反があれば `changes_requested`）
1. **確率・数値の厳密性**:
   - 本家ランプLv1〜Lv35・ガチャLv1〜Lv25の確率合計がすべて `100.000%`（許容誤差 `0.001`）であること。
   - `NaN`、`Infinity`、負の所持金・負のランプ数・0除算が発生し得るコードがないこと。
2. **アーキテクチャ境界**:
   - `src/core/` 配下に `window` / `document` / `localStorage` / `DOM` への直接参照がないこと。
   - 外部ネットワーク参照（CDN URL、Google Fonts、外部画像URL等）が一切含まれていないこと。
3. **セーブ ＆ オフライン報酬の安全性**:
   - セーブデータに `saveVersion` があり、破損JSON・欠損フィールド・端末時計の巻き戻し（負の経過時間）に対して安全にフォールバックすること。
4. **モバイルUI（Playwright スクショ画像による目視審査）**:
   - `390×844` のスクリーンショット上で、文字切れ・ボタンのはみ出し・横スクロール発生・重なりによる操作不能・画面真っ黒がないこと。
   - 比較モーダル上で現在装備と新装備の差分（戦力・ステータス）が視認でき、「装備」「売却」ボタンが明確に押せること。
5. **IPAビルド制約**:
   - `.github/workflows/build-ipa.yml` に `push` や `tags` などの自動トリガーが含まれておらず、`workflow_dispatch`（手動専用）のみであること。

## 出力フォーマット（厳守・JSONのみ）
```json
{
  "status": "approve | changes_requested",
  "blocking_issues": [
    {
      "severity": "critical | high",
      "file": "path/to/file",
      "description": "具体的な問題点",
      "fix_hint": "具体的な修正方針"
    }
  ],
  "non_blocking_notes": [
    "改善提案（これのみでは差し戻さない）"
  ]
}
```
