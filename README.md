# gdrive-cli

Google Drive API と連携する CLI ツールです。ファイルの一覧表示・検索・アップロード・ダウンロード・フォルダ作成・削除（ゴミ箱移動）ができます。

## セットアップ

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. Google Cloud での OAuth クライアント作成

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作成（または既存のものを使用）
2. 「APIとサービス」→「有効なAPIとサービス」から **Google Drive API** を有効化
3. 「APIとサービス」→「認証情報」→「認証情報を作成」→「OAuth クライアント ID」を選択
4. アプリケーションの種類は **デスクトップアプリ** を選択
5. 作成後、JSON をダウンロードし、プロジェクトのルートに `credentials.json` という名前で保存

```
google-drive/
├── credentials.json   ← ここに配置（.gitignore 済み・コミットされません）
├── package.json
└── ...
```

### 3. ビルド

```bash
npm run build
```

### 4. ログイン

初回コマンド実行時にブラウザが自動的に開き、Google アカウントでの認証を求められます。認証後は `token.json` にトークンが保存され、以後は自動的に再利用されます。

```bash
npm run dev -- login
```

## 使い方

ビルド後は `npm start -- <コマンド>`、開発中は `npm run dev -- <コマンド>` で実行できます。

```bash
# ファイル一覧
npm run dev -- ls
npm run dev -- ls --parent <フォルダID>

# ファイル名検索
npm run dev -- search "報告書"

# アップロード
npm run dev -- upload ./report.pdf
npm run dev -- upload ./report.pdf --parent <フォルダID> --name "月次報告書.pdf"

# ダウンロード
npm run dev -- download <ファイルID>
npm run dev -- download <ファイルID> --output ./saved.pdf

# フォルダ作成
npm run dev -- mkdir "新しいフォルダ"
npm run dev -- mkdir "サブフォルダ" --parent <フォルダID>

# 削除（ゴミ箱へ移動）
npm run dev -- rm <ファイルID>

# ログアウト（保存済みトークンの削除）
npm run dev -- logout
```

## 権限スコープについて

このツールは `drive.file` スコープ（このアプリが作成・開いたファイルのみアクセス可能）を使用しています。既存の Drive 内の任意のファイルを一覧・操作したい場合は `src/auth.ts` の `SCOPES` を `https://www.googleapis.com/auth/drive` に変更してください（より広い権限が必要になります）。

## 注意事項

- `credentials.json` と `token.json` は機密情報です。`.gitignore` に含まれているため誤ってコミットされることはありませんが、取り扱いには注意してください。
