# データベース設計

## 1. この文書の使い方

**完成したスキーマは書いてありません。**

必要なテーブルとカラムの「一覧」だけを示します。
型・制約・デフォルト値・インデックス・リレーションは、あなたが決めて `design/er.md` にまとめてください。

一部のセルはすでに埋まっています。それは「そこは考えどころではない」か「ヒントとして残した」箇所です。
`?` になっているセルが、あなたが考える箇所です。

## 2. テーブル一覧

| テーブル | 役割 |
| --- | --- |
| `auth.users` | Supabase Auth が自動生成。触らない |
| `profiles` | アプリ固有のユーザー情報。ロールを持つ |
| `conversations` | 1人のユーザーと管理者チームの会話 |
| `messages` | 会話に属する発言 |

### なぜ `conversations` が要るのか

`messages` に `user_id` と `is_from_admin` を持たせるだけでも動きます。
それでも会話テーブルを分けるのは、**管理画面の一覧（最新メッセージ順）を素直に引くため**と、将来「対応中 / 完了」といったステータスを持たせる余地を残すためです。

> 「なくても動くものを、なぜ作るのか」を説明できるようにしてください。
> 逆に、**分けない設計を選んでも構いません。** その場合は M-02（最新メッセージ順の一覧）をどう実現するか設計書に書いてください。

## 3. `profiles`

| カラム | 型 | 制約 | 説明 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK, FK → `auth.users(id)` | Auth のユーザーIDと同一にする |
| `role` | ? | ? | `user` / `admin` |
| `display_name` | ? | ? | 管理画面の一覧に出す名前 |
| `created_at` | `timestamptz` | ? | |

### 考えること

1. **`role` の型**：`text` にするか、PostgreSQL の `enum` 型を作るか、`text` + `CHECK` 制約にするか。それぞれの利点・欠点は？
2. **`role` のデフォルト値**：デフォルトを `admin` にしたら何が起きますか？
3. **`display_name` は NULL を許すか**：許すなら、管理画面の一覧で NULL のときに何を表示しますか？
4. **`id` の外部キーに `ON DELETE` を付けるか**：Auth 側でユーザーが削除されたら、profiles はどうなってほしいですか？
5. **profiles 行はいつ作られるか**
   - 案1：サインアップ成功後にクライアントが `insert` する
   - 案2：DB トリガー（`auth.users` への INSERT を契機に自動作成）
   - 案1には**穴があります**。サインアップは成功したが insert が失敗した／ユーザーがその瞬間にタブを閉じた場合、「Auth にはいるが profiles にいないユーザー」が生まれます。そのユーザーは次回ログイン時に何が起きますか？

## 4. `conversations`

| カラム | 型 | 制約 | 説明 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | ? | ? | 問い合わせをしている一般ユーザー |
| `last_message_at` | ? | ? | 一覧の並び替えに使う |
| `created_at` | ? | ? | |

### 考えること

1. **「ユーザー1人につき会話1つ」をDBレベルでどう保証するか。** アプリのコードで「なければ作る」だけだと、同時に2リクエスト来たときに2行できる可能性があります。`user_id` にどんな制約を付けますか？
2. **`last_message_at` は必要か。** `messages` を毎回 `MAX(created_at)` で集計すれば要りません。それでも列を持つのはなぜですか？ 逆に、列を持つと何が面倒になりますか？（ヒント：更新を忘れると壊れます）
3. `last_message_at` を更新するのは誰ですか。アプリのコードか、DB トリガーか
4. 会話が1件もないユーザーがログインしたとき、会話はいつ作られますか。**最初のメッセージを送った瞬間**か、**画面を開いた瞬間**か

## 5. `messages`

| カラム | 型 | 制約 | 説明 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `conversation_id` | ? | ? | どの会話に属するか |
| `sender_id` | ? | ? | 誰が送ったか |
| `body` | ? | ? | 本文 |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### 考えること

1. **`body` の長さ制限を DB でも掛けるか。** フロントで zod により 1000 文字に制限しています。DB でも `CHECK (char_length(body) <= 1000)` を付ける意味はありますか？（ヒント：フロントのバリデーションは、`curl` で API を直接叩く人には無力です）
2. **「管理者からのメッセージ」をどう表現するか**
   - 案1：`sender_id` に管理者の `profiles.id` を入れ、表示時に role を見て左右を決める
   - 案2：`sender_role` カラムを別に持つ
   - 案1は、管理者が退職して profiles が消えたら過去メッセージがどうなりますか？
   - 案2は、非正規化です。冗長ですが、何が得られますか？
3. **`conversation_id` の外部キーに `ON DELETE CASCADE` を付けるか。** 会話を消したらメッセージも消えてほしいですか？
4. **インデックスを張るべきカラムはどれか。** 履歴取得のクエリは `WHERE conversation_id = $1 ORDER BY created_at` です。このクエリが遅くならないために何が必要ですか？

## 6. リレーション

ER図はあなたが書きます。ここには多重度だけ示します。

- `profiles` 1 : N `conversations`（ただし4章の設計次第で 1 : 1 になり得る）
- `conversations` 1 : N `messages`
- `profiles` 1 : N `messages`

`design/er.md` に Mermaid で図を書き、各カラムの型と主キー・外部キーを明示してください。

<details>
<summary>Mermaid ER図の記法（クリックで開く）</summary>

```
erDiagram
    parent ||--o{ child : "説明"

    parent {
        uuid id PK
        text name
    }
    child {
        uuid id PK
        uuid parent_id FK
        text value "コメント"
    }
```

多重度の記号：

| 記法 | 意味 |
| --- | --- |
| `||--||` | 1 対 1 |
| `||--o{` | 1 対 0以上 |
| `||--|{` | 1 対 1以上 |

</details>

## 7. Row Level Security（RLS）

Supabase では、テーブルに RLS を有効化しないと **anon key を持つ誰もが全行を読み書きできます**。

`docs/architecture.md` 6章で「サーバーはどのキーを使うか」を考えました。その結論によって、RLS の重要度が変わります。

- サーバーが `anon key` + ユーザーの JWT で動くなら、RLS が権限チェックそのものです
- サーバーが `service_role key` で動くなら、RLS は素通りします。**権限チェックはあなたのコードの責任です**

### いずれにせよ、やること

1. `profiles` / `conversations` / `messages` の3テーブルで RLS を **有効化**する
2. 少なくとも「ブラウザから anon key で直接叩いても、他人のメッセージが読めない」状態にする

### ポリシーの設計

以下の表の「ポリシーの条件」を埋めてください。

| テーブル | 操作 | 誰に許すか | ポリシーの条件 |
| --- | --- | --- | --- |
| `profiles` | SELECT | 本人 | `auth.uid() = id` |
| `profiles` | SELECT | 管理者 | ? |
| `profiles` | UPDATE | 本人 | ? |
| `conversations` | SELECT | 会話の当事者 | ? |
| `conversations` | SELECT | 管理者 | ? |
| `messages` | SELECT | 会話の当事者 | ? |
| `messages` | INSERT | 会話の当事者 | ? |
| `messages` | UPDATE / DELETE | 誰にも許さない | （ポリシーを作らなければ拒否されます） |

### 罠

**「管理者かどうか」を判定するポリシーを `profiles` テーブル自身に書くと、無限再帰します。**

```sql
-- これは動きません（profiles のポリシーの中で profiles を読んでいる）
create policy "admins read all profiles" on profiles
  for select using (
    (select role from profiles where id = auth.uid()) = 'admin'
  );
```

Supabase / PostgreSQL でこれを回避する定石があります。調べてください。
キーワード：`SECURITY DEFINER` 関数、JWT のカスタムクレーム、`auth.jwt()`。

どちらの方法を採るかは自由ですが、**選んだ理由を書いてください**。

## 8. マイグレーションの管理

Supabase の Table Editor（GUI）でぽちぽち作ると、**同じスキーマを他人が再現できません**。

以下のいずれかで、スキーマを SQL としてリポジトリに残してください。

- `supabase/migrations/*.sql` に SQL ファイルを置く（Supabase CLI）
- `db/schema.sql` に `CREATE TABLE` 文をまとめて置く

レビュー時、講師はあなたのリポジトリを clone して自分の Supabase プロジェクトにスキーマを流します。**流せなければレビューできません。**

## 9. 動作確認

実装前に、SQL エディタで以下が通ることを確認しておくと後が楽です。

```sql
-- 管理画面の一覧クエリ（最新メッセージ順）
-- あなたのスキーマで、これに相当するクエリを書いてみてください
select ...
from conversations c
join profiles p on ...
order by ...;
```

このクエリが素直に書けないなら、スキーマ設計を見直すサインです。
