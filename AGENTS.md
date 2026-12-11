# AGENTS.md — AI開発・継続改修ガイドライン

このリポジトリは **単一コードベースでブラウザ版とPWA版を両立** しています。今後の機能追加・素材変更・バグ修正を行う際は、以下の仕様と不変条件を必ず維持してください。

## 1. 必ず維持すべきPWA・画面仕様

1. **相対パス・サブディレクトリ互換（GitHub Pages 前提）**
   - `manifest.webmanifest` の `id` / `start_url` / `scope` / `icons[].src`、`sw.js` の `CORE_ASSETS` / `MEDIA_ASSETS`、および `pwa.js` の登録パス (`./sw.js`, `scope: './'`) は必ず **相対パス** を維持してください（`/` 固定にしないこと）。
2. **アイコン要件**
   - `assets/web/icon-192.png` / `icon-512.png` は `purpose: "any"`、セーフゾーン余白付きの `icon-maskable-192.png` / `icon-maskable-512.png` は `purpose: "maskable"` として分離維持してください。
   - iOS 用 `<link rel="apple-touch-icon" href="assets/web/apple-touch-icon.png">`（PNG 180×180）を削除しないでください。
3. **ブラウザ版 / PWA版の画面・ボタン制御**
   - タイトル画面の「アプリとしてインストール」（`#pwaInstallBtn`）は PWA 起動時（`standalone` / `fullscreen`）およびゲームプレイ中には自動非表示にしてください。
   - スマートフォン PWA 版（`isSmartphoneDevice && isStandaloneDisplay`）では、フルスクリーン切替ボタン（`#fullscreenBtn` および `#inGameFullscreenBtn`）を余白を残さず非表示にし、横画面ロック試行＋縦持ち時の回転案内を維持してください。
   - PC ブラウザ版・PC PWA版・スマートフォン ブラウザ版では、既存のフルスクリーン切替機能（タイトル画面ボタン＋ゲーム中音声ドック内アイコン）を維持してください。
4. **安全な自動アップデートと他ゲーム非干渉**
   - `sw.js` では `install` 中に無条件で `self.skipWaiting()` を呼ばないでください（プレイ中の強制リロード防止）。`pwa.js` からの `SKIP_WAITING` メッセージ（タイトル画面やステージクリア時など安全なタイミング）のみで切り替えます。
   - `sw.js` のキャッシュ名は必ず `cosmic-ecosystem-lab::<scopeHash>::` プレフィックスを維持し、`activate` 時もこのプレフィックス配下の旧キャッシュだけを削除してください。他ゲームのキャッシュや `localStorage` を削除してはなりません。
5. **セーブデータの保護**
   - 以下の `localStorage` キーの互換性を維持してください（破壊的変更が必要な場合は必ずマイグレーション処理を実装すること）:
     - `ecosystem.progress.v1`
     - `ecosystem.story.v2.2.read`
     - `ecosystem.playback.v1`
     - `ecosystem.audio.v2`
   - 新しい設定キーを追加した場合は、`game.html` の `SAVE_TRANSFER_KEYS` にも追記してエクスポート／インポート対象に含めてください。

## 2. 変更後の必須コマンド

コード・CSS・画像・音声・ステージデータを追加・変更したら、コミット前に必ず以下を実行してください。

```bash
npm run build   # scripts/update-pwa-manifest.mjs で sw.js と pwa-manifest.json を自動同期 + 構文チェック
npm run lint    # 全JSファイルの構文チェック
```

- `sw.js` の `// === PWA_SYNC_START ===` 〜 `// === PWA_SYNC_END ===` マーカーは削除しないでください（自動バージョン更新に使用します）。
- 新たなコアファイル（初回起動に必須な JS / CSS / フォント）を増やした場合は `scripts/update-pwa-manifest.mjs` の `CORE_FILES` に追加してください。`assets/web/`・`assets/fonts/`・`audio/`・`story/` 配下の素材は自動検出されます。
