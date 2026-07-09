# WebSocket / Socket.io

WebSocket は今回が初学習です。この文書は**最低限の地図**です。
実装に必要なことがすべて書いてあるわけではありません。公式ドキュメントを読む前提で書いています。

- Socket.io 公式：https://socket.io/docs/v4/
- MDN WebSocket：https://developer.mozilla.org/ja/docs/Web/API/WebSockets_API

## 1. なぜ WebSocket が要るのか

これまで学んだ HTTP は「クライアントが聞いて、サーバーが答える」形でした。
サーバーの側から勝手に話しかけることはできません。

チャットでは「相手が送信した瞬間に、こちらの画面へ届く」必要があります。HTTP だけで実現しようとすると、こうなります。

| 手法 | やり方 | 問題 |
| --- | --- | --- |
| ポーリング | 1秒ごとに `GET /api/messages` を叩く | 新着がなくてもリクエストが飛ぶ。無駄が大きい。最大1秒遅れる |
| ロングポーリング | リクエストを保留し、新着が来たら返す | 実装が複雑。接続が都度切れる |
| WebSocket | 一度接続を張り、双方向に流す | 接続の維持・切断・再接続を自分で面倒みる必要がある |

WebSocket は、最初に HTTP でハンドシェイクし、そのコネクションを「昇格（Upgrade）」して双方向の通信路に変えます。
以降、サーバーからいつでもクライアントへデータを送れます。

## 2. Socket.io は WebSocket そのものではない

Socket.io は WebSocket を**含む**ライブラリです。素の WebSocket API に、以下を足しています。

| 機能 | 説明 |
| --- | --- |
| フォールバック | WebSocket が使えない環境で HTTP ロングポーリングへ自動で切り替える |
| 自動再接続 | 切断時に指数バックオフで再接続を試みる |
| イベント | `socket.emit('name', data)` / `socket.on('name', cb)` という名前付きのやり取り |
| ルーム | 接続をグループ化し、グループ単位でブロードキャストできる |
| ACK | 送信に対する応答を受け取れる |

**重要**：Socket.io のクライアントは Socket.io のサーバーとしか話せません。素の `new WebSocket(...)` では接続できません。

## 3. 最小の形

サーバー：

```ts
import { Server } from 'socket.io';

const io = new Server(httpServer, { cors: { origin: '...' } });

io.on('connection', (socket) => {
  console.log('connected', socket.id);

  socket.on('disconnect', (reason) => {
    console.log('disconnected', socket.id, reason);
  });
});
```

クライアント：

```ts
import { io } from 'socket.io-client';

const socket = io(import.meta.env.VITE_SOCKET_URL, {
  auth: { token: /* JWT */ },
});
```

**まずここまでを動かし、`connected <id>` がサーバーのログに出ることを確認してください。**
ここで詰まる原因のほとんどは CORS か URL です。ブラウザの Network タブで `socket.io/?EIO=4...` のリクエストを見てください。

## 4. 概念

### 4.1 socket

1つのブラウザタブとサーバーの間の1本の接続です。`socket.id` で識別されます。

**注意**：`socket.id` は**再接続すると変わります**。ユーザーの識別子として使ってはいけません。

### 4.2 emit と on

```ts
// 送る
socket.emit('event:name', payload);

// 受ける
socket.on('event:name', (payload) => { ... });
```

イベント名は自由です。だからこそ**設計しないと破綻します**。

### 4.3 誰に届くのか

これが最も混乱するところです。

| 書き方 | 届く先 |
| --- | --- |
| `socket.emit(...)` | その socket 1つだけ（送ってきた本人） |
| `io.emit(...)` | 接続中の**全員** |
| `socket.broadcast.emit(...)` | 本人**以外**の全員 |
| `io.to('room').emit(...)` | room にいる全員（本人が room にいれば本人も含む） |
| `socket.to('room').emit(...)` | room にいる、本人**以外** |

> チャットで `io.emit()` を使うと、**全ユーザーに全メッセージが届きます**。他人の問い合わせ内容が全員に見えます。
> 必ずルームを設計してください。

### 4.4 ルーム

```ts
socket.join('conversation:abc-123');
io.to('conversation:abc-123').emit('message:new', message);
```

ルームは文字列のラベルにすぎません。事前に作る必要はなく、`join` した瞬間にできます。

**あなたが設計すること：**

- ルームの単位は何か。会話ごと？ ユーザーごと？
- 管理者はどのルームに入るのか。**今開いている会話のルームだけに入ると、他の会話の新着を受け取れません**（要件 M-07）
- 管理者が別のユーザーを選択したとき、前のルームを `leave` すべきか
- ルーム名の命名規則をどう決めるか。`abc-123` のような裸のIDだと、会話IDとユーザーIDが衝突しませんか？

### 4.5 ACK（送達確認）

`emit` の最後にコールバックを渡すと、サーバーから応答を受け取れます。

```ts
// client
socket.emit('message:send', payload, (res) => {
  // res をどう定義するかは、あなたが決める
});

// server
socket.on('message:send', async (payload, ack) => {
  // ...
  ack(/* ここに返すもの */);
});
```

`docs/architecture.md` 2章の「案A（WSだけで完結）」を選ぶなら、この仕組みが必須です。
成功と失敗をどう表現するか（`{ ok: true, message }` / `{ ok: false, error }` など）を設計してください。

タイムアウトを付ける方法もあります（`socket.timeout(5000).emit(...)`）。調べてください。

## 5. 認証

**`io.on('connection')` に到達した時点で、その接続が誰なのかを既に知っている**必要があります。
接続後に「僕はユーザーAです」と `emit` させるのは駄目です。誰でも名乗れてしまいます。

Socket.io にはミドルウェアがあります。

```ts
io.use(async (socket, next) => {
  const token = socket.handshake.auth.token;
  // 1. token がなければ next(new Error(...)) で拒否
  // 2. Supabase でトークンを検証
  // 3. 検証できたら socket.data に user を入れて next()
});
```

### 考えること

- 検証済みのユーザー情報をどこに保持するか（`socket.data` が用意されています）
- 拒否したとき、クライアント側では何が起きるか。`socket.on('connect_error', ...)` で受け取れます。**画面に何を出しますか？**
- ハンドラの中で「この socket は本当にこの会話の当事者か」を毎回確認するか。それとも `join` した時点で保証されているとみなすか
  - 後者を選ぶなら、`join` の権限チェックは絶対に外せません

### 型の話

`socket.data` はデフォルトで `any` 相当です。要件 N-01 は `any` 禁止です。
Socket.io は型パラメータでイベントと `socket.data` の型を指定できます。

```ts
const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(...)
```

`shared/types/events.ts` にこれらの型を定義し、フロントとサーバーの両方から import してください。
**これができると、イベント名のタイポがコンパイルエラーになります。** この課題で最も気持ちのいい瞬間の1つです。

## 6. 切断と再接続

### 切ることを忘れない

React で `useEffect` の中で接続したら、クリーンアップで切断してください。

```ts
useEffect(() => {
  // 接続
  return () => {
    // ここで何をすべきか？
  };
}, [/* 依存配列に何を入れるか？ */]);
```

**依存配列を間違えると、レンダリングのたびに新しい接続が作られます。**
サーバーのログに `connected` が延々と流れるなら、それが起きています。

`socket` インスタンスをコンポーネントの外（モジュールスコープ）で作るか、`useRef` で持つか、Context で1つだけ作るか。**どこに置くかは状態管理設計の一部です。**

### 再接続中に届いたメッセージ

WS が切れている 3 秒間に管理者が返信したら、そのメッセージはユーザーに届きません。Socket.io は再接続しますが、**切断中のメッセージを勝手に補完してはくれません**。

MVP での対処：**再接続時に履歴を取り直す**。それで十分です。

```ts
socket.on('connect', () => {
  // 初回接続時にもここが呼ばれることに注意
});
```

- 初回接続と再接続を区別する必要はありますか？
- 履歴を取り直したとき、画面のメッセージ配列をどう置き換えますか。単に上書きすると、何か失われますか？

### 切断の理由

`socket.on('disconnect', (reason) => ...)` の `reason` は複数あります。
`io server disconnect`（サーバーが切った）の場合、**Socket.io は自動再接続しません**。手動で `socket.connect()` を呼ぶ必要があります。

要件 E-06（切断がユーザーに分かる）を満たすため、接続状態を state に持ち、画面に出してください。

## 7. あなたが設計すること（イベント設計）

`design/events.md` に、以下を表形式で書いてください。

### 最低限、以下の問いに答えること

1. **イベント名の命名規則**は？（`message:send` / `sendMessage` / `MESSAGE_SEND` など）
2. **client → server** のイベントは何と何か。それぞれの payload の型は？
3. **server → client** のイベントは何と何か。それぞれの payload の型は？
4. **エラーはどう伝えるか**。専用のイベントか、ACK の戻り値か
5. **ルームの単位と命名規則**は？
6. **接続時のフロー**：認証 → どのルームに join するか。ロールによって違うか
7. 管理者が会話を切り替えたとき、何が起きるか

### ヒント：おそらく必要になるイベント

これは**答えではありません**。名前も、これで全部かどうかも、あなたが決めます。

- 「メッセージを送る」
- 「新しいメッセージが届いた」
- 「（管理者が）ある会話を見始めた」
- 「会話の最終更新時刻が変わった」（管理画面の一覧の並び替え用）

最後のものは、`message:new` を管理者も受け取れば不要かもしれません。**イベントを1つにまとめるか分けるか**は設計判断です。

### 提出フォーマット例

```markdown
## client → server

### message:send

| 項目 | 内容 |
| --- | --- |
| 送信者 | user / admin |
| 前提 | 認証済み・当該会話のルームに join 済み |
| payload | `{ conversationId: string; body: string }` |
| ACK | `{ ok: true; message: Message } \| { ok: false; error: string }` |
| サーバーの処理 | 1. 権限確認 2. ... |
| 副作用 | ... へブロードキャスト |
| エラー時 | ... |
```

## 8. デバッグ

- クライアント：ブラウザのコンソールで `localStorage.debug = 'socket.io-client:*'` を実行してリロード
- サーバー：`DEBUG=socket.io:* npm run dev`
- Chrome DevTools → Network → WS タブ → フレームを1件ずつ見られます

**「メッセージが届かない」ときの切り分け順**

1. そもそも接続できているか（`connect` イベントは発火したか）
2. クライアントは `emit` しているか（Network → WS でフレームを確認）
3. サーバーは受け取っているか（ハンドラの先頭に `console.log`）
4. サーバーは正しいルームへ `emit` しているか（`io.sockets.adapter.rooms` を出力してみる）
5. 受信側はそのルームに `join` しているか
6. 受信側の `on` のイベント名は、送信側と**完全に一致**しているか

6 が原因のことが本当に多いです。だから 5章の「型で縛る」が効きます。

## 9. よくある落とし穴

| 症状 | 原因 |
| --- | --- |
| 接続できない。Network に CORS エラー | Socket.io の CORS 設定を忘れている（Express の CORS とは別） |
| メッセージが2回表示される | `useEffect` が2回走っている（StrictMode）／ `on` の解除漏れ ／ 送信時にローカル追加と WS 受信の両方で追加している |
| 接続が無限に増える | `useEffect` の依存配列に毎回新しくなる値が入っている |
| 自分の送信が自分に届かない | `socket.to(room)` を使っている（本人を除外する） |
| 他人のメッセージが見える | `io.emit()` を使っている |
| リロードすると管理画面の選択が消える | 選択状態を state だけに持っている（URL に持たせる選択肢がある） |
| 本番で動かない | `localhost` をハードコードしている |

### React StrictMode の話

開発時、React は `useEffect` を意図的に2回実行します（クリーンアップの実装漏れを検出するため）。
**接続が2本張られたら、それはあなたのクリーンアップが正しくない証拠です。** StrictMode を切って隠すのではなく、直してください。

## 10. 発展課題（Must を終えた人だけ）

余力があれば。優先度は Could です。

1. **「入力中…」の表示**：どのイベントを足しますか。1文字打つたびに `emit` していませんか（debounce）
2. **既読管理**：`messages` に列を足しますか、別テーブルにしますか
3. **オンライン状態**：管理者がオンラインかどうかをユーザー画面に出す。切断を検知する必要があります
4. **楽観的更新**：送信ボタンを押した瞬間に画面へ出し、失敗したら「送信できませんでした [再送]」に変える。`id` はどうしますか

いずれも、まず `design/events.md` を更新してから実装してください。**設計を後追いで書き足す練習**です。
