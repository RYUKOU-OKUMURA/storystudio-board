# StoryStudio Board

YouTube動画制作における「構成（ボード）」「素材（カード）」「本文（台本）」を、3ペインUIで管理するツール。

## 技術スタック

- **Frontend**: Astro + React (Islands) + Tailwind CSS + Nano Stores
- **Backend**: Google Apps Script (Web App)
- **Data**: Google Sheets
- **Hosting**: Vercel (Frontend)

## セットアップ

### 1. フロントエンド

```bash
npm install
cp .env.example .env.local
# .env.local の PUBLIC_GAS_API_URL を GAS デプロイ後に設定
npm run dev
```

### 2. Google Sheets 準備

1. [Google Sheets](https://sheets.google.com) で新規スプレッドシートを作成
2. スプレッドシートIDをコピー（URLの `/d/SPREADSHEET_ID/` の部分）
3. 5シートを作成（またはGAS初回実行で自動作成）: `projects`, `boards`, `lanes`, `cards`, `board_cards`

### 3. GAS (Google Apps Script) セットアップ

```bash
cd gas
clasp login
clasp create --type webapp --title "StoryStudio Board API" --rootDir .
# .clasp.json が生成される。scriptId を確認
```

`gas/Config.gs` の `setSpreadsheetId` 内で `YOUR_SPREADSHEET_ID` を実際のスプレッドシートIDに変更し、GASエディタで実行するか:

```bash
clasp push
# GAS エディタ (clasp open) で setSpreadsheetId を実行
```

Web App としてデプロイ:

```bash
clasp deploy --description "v1"
```

デプロイURLを取得し、`.env.local` の `PUBLIC_GAS_API_URL` に設定。

### 4. Vercel デプロイ

```bash
npm run build
vercel
# 環境変数 PUBLIC_GAS_API_URL を Vercel ダッシュボードで設定
# デプロイ後、本番URLで動作確認
```

## 開発

- `npm run dev` - 開発サーバー起動
- `npm run build` - ビルド
- `npm run preview` - ビルドプレビュー

## ディレクトリ構成

```
├── src/
│   ├── components/   # React/ Astro コンポーネント
│   ├── layouts/      # レイアウト
│   ├── lib/          # API クライアント等
│   ├── pages/        # ページ
│   ├── stores/       # Nano Stores
│   └── styles/       # グローバルCSS
├── gas/              # GAS ソース (clasp 管理)
│   ├── Api.gs
│   ├── Config.gs
│   └── SheetsService.gs
└── public/
```
