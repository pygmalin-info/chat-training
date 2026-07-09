# アーキテクチャ

この文書は「どこに何を置くか」の指針です。**細部はあなたが決めます。**

## 1. 全体構成

```mermaid
flowchart LR
    subgraph Browser["ブラウザ"]
        FE["React + Vite<br/>socket.io-client"]
    end

    subgraph Server["Node.js プロセス"]
        EX["Express<br/>REST API"]
        IO["Socket.io<br/>WebSocket"]
    end

    subgraph Supabase["Supabase"]
        AUTH["Auth"]
        DB[("PostgreSQL")]
    end

    FE -->|"① ログイン / サインアップ"| AUTH
    FE -->|"② REST + JWT"| EX
    FE <-->|"③ WebSocket"| IO
    EX -->|"④ 保存 / 取得"| DB
    IO -->|"⑤ JWT検証"| AUTH
```

### 各経路の役割

| # | 経路 | 担当 |
| --- | --- | --- |
| ① | ブラウザ → Supabase Auth | 認証。トークンの発行はここだけ |
| ② | ブラウザ → Express | メッセージ保存・履歴取得・一覧取得 |
| ③ | ブラウザ ↔ Socket.io | リアルタイム配信 |
| ④ | Express → PostgreSQL | 永続化。RLS またはサーバー側の権限チェックを通す |
| ⑤ | Socket.io → Supabase Auth | 接続時のトークン検証 |

## 2. 設計上の中心的な問い

この課題で最も考えてほしいのはここです。

> **メッセージ送信は、REST（②）と WebSocket（③）のどちらを通るべきか？**

3つの案があります。どれを選んでもよいですが、**選んだ理由と、捨てた案の欠点**を設計書に書いてください。

### 案A：WebSocket だけで完結

```
client --emit('message:send')--> server --insert--> DB
                                 server --broadcast--> 相手
```

- 素朴で経路が1本
- 送信結果（成功・失敗）をクライアントへどう返すか、自分で仕組みを作る必要がある

### 案B：REST で保存 → サーバーが WS で配信

```
client --POST /api/messages--> server --insert--> DB
                               server --broadcast--> 相手 + 自分
       <--201 Created----------
```

- 保存の成否が HTTP ステータスで自然に返る
- 経路が2本になる
- `docs/requirements.md` D-02（保存失敗時に配信しない）を素直に満たせる

### 案C：REST で保存 → クライアントが WS で配信

```
client --POST /api/messages--> server --insert--> DB
       <--201-----------------
client --emit('message:sent')--> server --broadcast--> 相手
```

- 一見すると自然
- **この案には明確な問題があります。** 悪意あるクライアントが、DB に保存していないメッセージを `emit` できてしまう。あるいは他人になりすませてしまう
- 「クライアントから送られてきた情報を信じてよいか」は、Web 開発で最も重要な問いの1つです

> 案Cを選ぶ人はいないでしょう。しかし**なぜ駄目なのかを言葉にできること**が、この課題の到達点の1つです。

### 案A vs 案B を判断する材料

- Socket.io には送信結果を返す仕組み（acknowledgement）があります。調べてください
- 「切断中にメッセージを送ろうとしたら」どうなるか、案ごとに考えてください
- 「REST は成功したが WS が切れていた」場合、送信者の画面にメッセージは出るべきか

## 3. リポジトリ構成

モノレポ（1リポジトリに frontend / backend / shared）を推奨します。npm workspaces でも、単にディレクトリを分けるだけでも構いません。

```
chat-support/
├── .env.example
├── .gitignore
├── README.md
├── design/                      ← あなたが提出する設計書
│   ├── CHANGELOG.md
│   ├── screens.md
│   ├── flow.md
│   ├── features.md
│   ├── er.md
│   ├── events.md
│   ├── components.md
│   └── state.md
├── docs/                        ← 本教材（変更しない）
├── shared/
│   └── types/                   ← フロント・バック共通の型
│       ├── message.ts
│       └── events.ts            ← WSイベントの型定義
├── server/
│   ├── src/
│   │   ├── index.ts             ← Express + Socket.io の起動のみ
│   │   ├── config/
│   │   │   └── env.ts           ← 環境変数の読み込みと検証
│   │   ├── lib/
│   │   │   └── supabase.ts      ← Supabase クライアントの生成
│   │   ├── middleware/
│   │   │   ├── auth.ts          ← REST 用: JWT 検証
│   │   │   └── error.ts         ← エラーハンドラ
│   │   ├── routes/
│   │   │   ├── messages.ts
│   │   │   └── conversations.ts
│   │   ├── services/            ← DB アクセスとビジネスロジック
│   │   │   └── messageService.ts
│   │   └── socket/
│   │       ├── index.ts         ← Socket.io サーバーの初期化
│   │       ├── auth.ts          ← WS 用: 接続時の認証
│   │       └── handlers/        ← イベントごとのハンドラ
│   └── package.json
├── web/
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx              ← ルーティング定義のみ
│   │   ├── lib/
│   │   │   ├── supabase.ts
│   │   │   ├── apiClient.ts     ← fetch のラッパ。JWT付与を集約
│   │   │   └── socket.ts        ← socket.io-client の生成
│   │   ├── schemas/             ← zod スキーマ
│   │   │   ├── auth.ts
│   │   │   └── message.ts
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   │   ├── AuthContext.tsx
│   │   │   │   ├── LoginForm.tsx
│   │   │   │   ├── SignupForm.tsx
│   │   │   │   └── RequireAuth.tsx   ← ルートガード
│   │   │   ├── chat/
│   │   │   │   ├── ChatPage.tsx
│   │   │   │   ├── MessageList.tsx
│   │   │   │   ├── MessageBubble.tsx
│   │   │   │   ├── MessageForm.tsx
│   │   │   │   └── hooks/
│   │   │   └── admin/
│   │   │       ├── AdminPage.tsx
│   │   │       ├── ConversationList.tsx
│   │   │       └── hooks/
│   │   └── components/          ← 汎用UI（Button, Spinner, ErrorText…）
│   └── package.json
└── package.json
```

**この構成は提案です。** 変更して構いませんが、以下の性質は保ってください。

- ページコンポーネントに `fetch` と `socket.on` とバリデーションが全部書かれている、という状態にしない
- 共通の型を frontend と backend で**コピペしない**
- Supabase クライアントの生成箇所を1つにする

## 4. レイヤーの責務

### server

| レイヤー | やること | やらないこと |
| --- | --- | --- |
| routes | リクエストの受け取り、入力検証、service の呼び出し、レスポンス整形 | SQL を書く |
| services | ビジネスロジック、DB アクセス | `req` / `res` に触る |
| socket/handlers | イベント受信、権限チェック、service の呼び出し、ブロードキャスト | SQL を書く |

> **routes と socket/handlers が同じ service を呼ぶ**形にできると、案Bを選んでも案Aを選んでもロジックが1箇所に収まります。

### web

| 種類 | やること |
| --- | --- |
| Page | データ取得・WS接続・状態の保持。子へ props で配る |
| 表示コンポーネント | props を受け取って描画するだけ。`useState` を持たない |
| フォーム | 自身の入力状態とバリデーション。送信は props の関数を呼ぶだけ |
| カスタムフック | 副作用（WS接続、履歴取得）のカプセル化 |

## 5. 認証トークンの流れ

```mermaid
sequenceDiagram
    participant C as ブラウザ
    participant SA as Supabase Auth
    participant EX as Express
    participant IO as Socket.io
    participant DB as PostgreSQL

    C->>SA: signInWithPassword(email, password)
    SA-->>C: session (access_token: JWT)

    Note over C: access_token を保持

    C->>EX: POST /api/messages<br/>Authorization: Bearer <JWT>
    EX->>SA: トークン検証
    SA-->>EX: user
    EX->>DB: INSERT
    DB-->>EX: 保存されたメッセージ
    EX-->>C: 201

    C->>IO: connect(auth: { token: JWT })
    IO->>SA: トークン検証
    SA-->>IO: user
    Note over IO: socket に user を紐づけて接続を許可
```

### 考えるべきこと

- **Socket.io の接続時に認証しないと何が起きるか。** 誰でも任意のルームに `join` できてしまいます
- `access_token` は有効期限があります。長時間開きっぱなしのタブで期限が切れたらどうなりますか？（MVP では「再接続時に新しいトークンを取り直す」程度で構いません。ただし気づいていること）
- JWT をどこから取り出すか。`supabase.auth.getSession()` を毎回呼ぶか、Context に持つか

## 6. Supabase クライアントの2種類

Supabase のキーには少なくとも2種類あります。

| キー | 使う場所 | 権限 |
| --- | --- | --- |
| anon key | ブラウザ | RLS が適用される。公開されてよい |
| service_role key | サーバーのみ | **RLS を無視する**。絶対に公開しない |

### 設計判断が必要な点

- サーバー（Express / Socket.io）は、どちらのキーで DB にアクセスすべきか
- `service_role` を使う場合、RLS が効かないということは、**権限チェックを誰がやるのか**
- 「ユーザーAが、ユーザーBの会話履歴を取りに来た」リクエストを、あなたのサーバーは弾けますか？

> ここは MVP でも手を抜かないでください。`GET /api/conversations/:id/messages` に他人の `id` を入れたら他人の会話が読める、というのはよくある事故です。

## 7. 環境変数

`.env.example` に最低限これらを列挙してください（値は空）。

```
# web/.env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_API_BASE_URL=
VITE_SOCKET_URL=

# server/.env
PORT=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
CORS_ORIGIN=
```

- `VITE_` プレフィックスの変数は**ビルド結果に埋め込まれます**。ブラウザから見えます
- `server/.env` に `SUPABASE_SERVICE_ROLE_KEY` を置くなら、`web/.env` には絶対に書かない
- 環境変数が未設定のままサーバーが起動して、実行時に `undefined` で落ちるのを防ぐ方法を考えてください（ヒント：起動時に zod で検証できます。zod はフロント専用のライブラリではありません）

## 8. CORS

フロント（Vite: 5173 など）とサーバー（3000 など）はオリジンが異なります。

- Express の CORS 設定が必要です
- **Socket.io の CORS 設定は Express とは別に必要です**。ここで詰まる人が多いです
- `origin: '*'` で全許可すると動きますが、なぜそれが望ましくないか考えてください

## 9. 実装の順番（推奨）

「リアルタイムから作らない」ことを強く推奨します。

1. Supabase にテーブルを作る（Table Editor / SQL）
2. サーバーを立て、`GET /api/health` が返ることを確認する
3. 認証を作る。ログインして `/chat` に入れる状態にする
4. `POST /api/messages` と `GET .../messages` を作る。**リロードすれば見える**チャットを完成させる
5. ここまでで中間レビューを受ける
6. Socket.io を足す。まず「接続できた」をログで確認する
7. 認証を足す。**認証なしの接続を拒否できる**ことを確認する
8. ルームを設計し、ブロードキャストする
9. 管理画面の一覧のリアルタイム更新

> 4 の時点で「動くアプリ」になっています。この状態を作ってから 6 に進んでください。
> リアルタイムから作ると、「メッセージが表示されない」原因が WS なのか DB なのか認証なのか、切り分けられなくなります。
