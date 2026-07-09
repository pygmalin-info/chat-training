# チャット問い合わせシステム（MVP）課題

未経験エンジニア向け・3週間フルスタック開発課題です。

React + TypeScript + Node.js + Socket.io + Supabase を使い、
一般ユーザーと管理者がリアルタイムでやり取りできる問い合わせチャットを設計・実装します。

## この課題のねらい

「動くものを作る」ことではなく、**設計 → 実装 → レビュー**の一連の流れを実務に近い形で経験することが目的です。
そのため、仕様書にはあえて答えが書かれていない箇所があります。自分で決め、決めた理由を説明できるようにしてください。

## ドキュメント一覧

| ファイル | 内容 |
| --- | --- |
| [docs/assignment.md](docs/assignment.md) | 課題の全体像・スケジュール・提出物 |
| [docs/requirements.md](docs/requirements.md) | 機能要件・非機能要件・受け入れ条件 |
| [docs/architecture.md](docs/architecture.md) | システム構成・ディレクトリ構成・責務分割 |
| [docs/database.md](docs/database.md) | テーブル一覧・RLS・設計課題 |
| [docs/websocket.md](docs/websocket.md) | WebSocket / Socket.io の学習と設計課題 |
| [docs/review-checklist.md](docs/review-checklist.md) | 自己レビュー・コードレビュー用チェックリスト |

`docs/teacher/` は講師用です。受講生は課題提出まで開かないでください。

## 開発環境（Docker）

Node をローカルに入れる必要はありません。Docker Desktop だけあれば動きます。

```bash
cp server/.env.example server/.env
cp web/.env.example web/.env
docker compose up
```

| URL | 中身 |
| --- | --- |
| http://localhost:5173 | フロントエンド（Vite） |
| http://localhost:3000/api/health | サーバーの疎通確認 |

`http://localhost:5173` を開いて、REST と WebSocket の両方が「接続済み」になれば足場は完成です。
`server/` と `web/` はコンテナにマウントされているので、ホスト側でファイルを編集すればそのまま反映されます。

Supabase は**クラウド版を各自で用意**します（コンテナには含めません）。プロジェクトを作るまでは
`/api/health` が `supabase: not_configured` を返しますが、それで正常です。URL とキーを入手したら
`server/.env` と `web/.env` に書いてください。

### よく使うコマンド

```bash
docker compose up -d              # バックグラウンド起動
docker compose logs -f server     # サーバーのログを追う
docker compose exec server sh     # コンテナに入る
docker compose exec server npm run typecheck
docker compose down               # 停止
docker compose build --no-cache   # package.json を変えたら再ビルド
```

> 依存は**コンテナの中**に入っています。`server/package.json` に何かを足したら `docker compose build` をやり直してください。

## 進め方

1. `docs/assignment.md` を読む
2. Week 1 で設計書を書き、レビューを受ける
3. Week 2〜3 で実装し、`docs/review-checklist.md` で自己レビューしてから提出する
