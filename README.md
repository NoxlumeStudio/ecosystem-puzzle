# 宇宙生態研究所 ～ワシらが地球を作り直すんじゃ！～

生態系のつながりを観察して地球を再生するパズルゲームです。  
単一の静的コードベースで **ブラウザ版** と **PWA（Progressive Web App）版** を同時に提供し、GitHub Pages（サブディレクトリ公開含む）でそのまま公開・継続開発できる構成になっています。

---

## PWA 仕様と構成

| ファイル | 役割 |
|---|---|
| `index.html` | 統一スケーリング用ホスト、PWAメタタグ、インストールボタン・案内モーダル、アップデート通知、オフライン表示 |
| `manifest.webmanifest` | Web App Manifest（相対パス `id`/`start_url`/`scope`、`standalone` + `landscape`、`any`/`maskable` 分離アイコン） |
| `sw.js` | ゲーム専用スコープ Service Worker（コア資産のアトミック事前キャッシュ、素材の段階的オフラインキャッシュ、旧キャッシュ自動掃除） |
| `pwa.js` | Service Worker 登録・安全な自動更新制御・インストールUI・オフライン検知 |
| `viewport.js` | 統一画面スケーリング（1280〜1600×900）、フルスクリーン制御、スマホPWA時の横画面誘導＆フルスクリーンボタン自動非表示 |
| `pwa-manifest.json` | 自動生成されるバージョン・キャッシュ対象一覧（`npm run pwa:sync` で更新） |
| `scripts/update-pwa-manifest.mjs` | 全ファイルの内容ハッシュから `CACHE_VERSION` とキャッシュ対象一覧を自動更新するスクリプト |

### 画面制御（ブラウザ版 / PWA版）

- **PC ブラウザ版 / PC PWA版 / スマートフォン ブラウザ版**: タイトル画面の「FULLSCREEN（おすすめ）」ボタンおよびゲーム中の音声ドック内フルスクリーンアイコンを維持します。
- **スマートフォン PWA版（ホーム画面起動）**:
  - `display: standalone` / `orientation: landscape` でアドレスバーなしの横画面起動を標準とします。
  - 対応端末では `screen.orientation.lock('landscape')` を安全に試行し、非対応端末（iPhone 等）の縦持ち時は「端末を横向きにしてください」と案内します。
  - 既存のフルスクリーン切替ボタンは自動非表示にし、余白が残らないようUIを詰めて表示します。

### 自動アップデートとキャッシュ分離

- `sw.js` のキャッシュ名は `cosmic-ecosystem-lab::<scopeHash>::core::<version>` / `media::<version>` のように **アプリID + 配置パスのハッシュ** で名前空間を分離しています。
- 同じ GitHub Pages ドメイン配下の他ゲームのキャッシュや保存データには一切干渉しません。
- 新バージョンの検出時はコア資産（HTML/CSS/JS/フォント/アイコン）がすべて正常取得できた場合のみ待機状態（`waiting`）に入り、**プレイ中は強制リロードしません**。タイトル画面やステージクリア時など安全なタイミングで更新バナーを表示し、「今すぐ更新」で新バージョンへ切り替えます。
- 更新に失敗した場合やオフライン時は、既存のキャッシュ済みバージョンで継続起動・プレイできます。

### セーブデータの保護と引き継ぎ

セーブデータは Service Worker のキャッシュ領域（Cache Storage）とは完全に分離された `localStorage` に保存されます。

- `ecosystem.progress.v1`（クリア状況・解放ステージ・配置セッション・ガイド状態）
- `ecosystem.story.v2.2.read`（既読会話・進行中イベント）
- `ecosystem.playback.v1`（自動再生設定・速度）
- `ecosystem.audio.v2`（全体/BGM/SE の音量・ミュート設定）

キャッシュ削除時にセーブデータが消えることはありません。また、iPhone（iOS Safari）のようにブラウザ版とホーム画面アプリ版で `localStorage` が分離される環境向けに、ゲーム内の「ルール」タブに **「💾 セーブデータの保存・引き継ぎ（JSON 書き出し／読み込み）」** を備えています。

---

## 今後の開発・更新・公開手順（GitHub Pages）

1. 通常どおり `game.html` / `ui-paper.css` / `assets/web/` / `audio/` / `story/` などを編集・追加します。
2. 公開（コミット・プッシュ）前に以下を実行します。

```bash
npm run build
```

（またはキャッシュ同期のみ行う場合は `npm run pwa:sync`）

`scripts/update-pwa-manifest.mjs` が変更ファイル・新規追加素材を自動検出し、`pwa-manifest.json` と `sw.js` の `CACHE_VERSION`・キャッシュ対象一覧を自動更新します。  
そのまま GitHub Pages へプッシュすれば、ブラウザ版とインストール済みPWA版の双方に自動アップデートが配信されます（ユーザーによる再インストールは不要です）。

### ローカル動作確認

```bash
npm run dev
# http://localhost:3000 で起動
npm run lint
```
