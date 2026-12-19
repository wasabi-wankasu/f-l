# f-l

LiveContainer（iOS）向けの完全オフライン放置RPG（キノコ伝説系システム）と、人間が介入せずに「**ユーザー代理ディレクター（レビューAI）** が理想レベルに達するまで **コードAI** へ新機能追加・UI/UX・バランス改善の指示を最低3〜最大8往復出し続ける」自律開発パイプライン。

## 特徴
- **100% オフライン動作**: 外部通信・CDN ゼロ。iOS 側は `WKWebView` + `WKURLSchemeHandler`（`flapp://local/`）と `Documents/save.json` 永続化で LiveContainer 完結。
- **本家準拠の確率テーブル**:
  - ランプ Lv1〜Lv35（`N`〜`EX+` の11段階）・必要コイン・売却経験値/金貨を完全収録（`src/data/lampTable.ts` / `src/data/rarities.ts`）。
  - 技能（Lv1〜15）/ 仲間（Lv1〜25）ガチャ確率＆UR天井テーブルも収録済み（`src/data/gachaTable.ts`）。
- **手動専用 IPA ビルド**: `.github/workflows/build-ipa.yml` は自動トリガーなし（`workflow_dispatch` のみ）。スマホの GitHub Actions から好きなタイミングで未署名 `.ipa` をビルド可能。

## ローカル / クラウド検証
```bash
npm ci
./scripts/verify-all.sh
```

## IPA ビルド手順（スマホのみ）
1. GitHub リポジトリの **Actions** タブを開く
2. **Build Unsigned IPA (Manual Only)** を選択
3. **Run workflow** をタップ（任意のバージョン名・Release公開有無を指定）
4. 生成された `f-l-*.ipa` を GitHub Releases（または Artifact）からダウンロードし、**LiveContainer** で開く
