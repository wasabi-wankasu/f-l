# f-l v0.1.0 タスクリスト

- [x] プロジェクト初期化・本家準拠確率データ（`lampTable.ts` / `gachaTable.ts` / `rarities.ts`）作成
- [x] 純粋コアロジック実装（`prng.ts`, `types.ts`, `equipment.ts`, `combat.ts`, `save.ts`, `engine.ts`）
- [x] アセット抽象化マニフェスト（`src/assets/manifest.ts`）＆ ネイティブセーブブリッジ（`src/bridge/storage.ts`）実装
- [x] iPhone縦画面UI ＆ Canvas常時オートバトル描画（`src/ui/`）実装
- [x] Vitest 単体＆シミュレーションテスト、Playwright iPhone仮想画面E2E＆オフライン遮断テスト実装
- [x] `scripts/verify-all.sh` 全通過確認
- [x] 独立レビューAI（`fl-reviewer`）によるコード＆スクショ監査と指摘反映
- [x] Swift + `WKWebView` + `XcodeGen` ラッパー（`ios/`）＆ 手動専用 `.github/workflows/build-ipa.yml` 構築
- [x] GitHub へプッシュ ＆ 自律開発スキル `f-l` 保存
