# 実験B テーマ2 レポート用コンテキスト（課題2-7 / show_dbdata）

> このファイルは Claude Desktop など、ローカルファイルにアクセスできない環境に
> そのまま貼り付けて使うための「自己完結コンテキスト」兼レポート下書きです。
> 設問1（システム構成図）と設問3（検索・分析サービスの実装）を含みます。
> 画面コピー（スクリーンショット）は各自で取得して該当箇所に貼り付けてください。

---

## 0. 前提・環境

- 構成：シンプルな3層クライアントサーバシステム
  - 第1層：ブラウザ（HTML/CSS/JavaScript）
  - 第2層：採点サーバ `saiten_server3.py`（Python 標準ライブラリ `http.server`、`localhost:3000`）
  - 第3層：MongoDBサーバ（採点サーバから `ieb_dbclient.IebDbClient` 経由でアクセス、コレクション名 `ieb_test`）
- 作業ディレクトリ：`~/ie/t2/7show_dbdata/`
- 主要ファイル
  - `index.html` / `mystyle.css`（課題2-6 の小テスト解答画面。`6saiten_db/` にある一式）
  - `show_dbdata.html`（DB全件表示。検索機能は無効の状態）
  - `show_dbdata2.html`（★今回作成。検索・分析サービスを追加）
  - `saiten_server3.py`（採点サーバ。`/api/saiten` と `/api/getdata` を処理）

---

## 1. 設問1：システム全体構成図

### 1-1. 構成図（テキスト版）

```
┌──────────────────────────────────────────────────────────────────────┐
│ 第1層：ブラウザ（クライアント）                                          │
│                                                                        │
│  ┌─────────────────────────┐   ┌──────────────────────────────────┐   │
│  │ index.html + mystyle.css │   │ show_dbdata.html / show_dbdata2  │   │
│  │  小テストの出題・解答     │   │  登録情報の表示・検索・分析       │   │
│  │  解答時間(laptime)計測    │   │  （show_dbdata2は検索/ランキング）│   │
│  └─────────────┬───────────┘   └───────────────┬──────────────────┘   │
└────────────────┼───────────────────────────────┼──────────────────────┘
                 │  ①POST /api/saiten            │  ②POST /api/getdata
                 │  （解答JSONを送信）            │  （全件取得を要求）
                 │  ←採点結果JSONを受信           │  ←全レコードのJSON配列を受信
                 ▼                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 第2層：採点サーバ  saiten_server3.py  （localhost:3000, http.server）   │
│                                                                        │
│  do_POST() でURLパスを判定                                             │
│   ・/api/saiten  → saiten()で採点 → makeRecord()でレコード化           │
│                   → write2textfile()/write2MongoDB()で保存 → 結果返却   │
│   ・/api/getdata → readMongoDB()で全件読み出し → JSON配列で返却         │
└──────────────────────────────┬─────────────────────────────────────────┘
                  IebDbClient(insert_one / find_all) 経由
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 第3層：MongoDBサーバ   collection = "ieb_test"                          │
│  1レコード（ドキュメント）= 学生1回分の解答＋採点結果                    │
└──────────────────────────────────────────────────────────────────────┘
```

### 1-2. 各要素の役割・機能

| 要素 | 役割・機能 |
|------|-----------|
| **index.html** | 小テストの出題画面。学籍番号・氏名の入力欄と問1〜問5を表示。`stopwatch_simple.js` で各問の解答時間(laptime)を計測し、解答内容と合わせて JSON 化して採点サーバへ送信する。受信した採点結果に応じて正解の問の背景を緑（`.correct`）にする。 |
| **mystyle.css** | index.html の見た目を整えるスタイルシート。問題文フォント、入力欄、ラジオボタン拡大、`.hide`（非表示）、`.correct`（正解時の薄緑＋「正解！」表示）などを定義。 |
| **show_dbdata.html** | DBの全件表示画面。SUBMITで `/api/getdata` を呼び、返ってきた全レコードを `<li>` に展開して表示する。検索ワード欄はあるが機能は無効（「検索機能無効です」と明記）。 |
| **show_dbdata2.html** | ★今回作成。show_dbdata.html をコピーして検索・分析機能を追加（設問3）。詳細は後述。 |
| **saiten_server3.py** | 採点サーバ本体。`http.server` でHTTP POSTを待ち受け、`do_POST()` でURLパスにより処理を振り分ける（`/api/saiten`＝採点・保存、`/api/getdata`＝全件読み出し）。MongoDBへの読み書きは `IebDbClient` を使う。 |
| **MongoDBサーバ** | 永続化データベース。コレクション `ieb_test` に学生の解答・採点結果ドキュメントを蓄積する。過去の学生分も含め多量のデータが残っている（設問3の分析対象）。 |

### 1-3. MongoDBのドキュメント構造（1レコード）

`makeRecord()` が生成し、`IebDbClient.insert_one()` が登録日時等を付加する。

```json
{
  "_id":      "ObjectId(...)",          // MongoDBが自動付与（getdata応答時に削除される）
  "exec_uid": "...",                    // IebDbClientが付与
  "date":     "ISODate(...)",           // IebDbClientが付与（登録日時）
  "client": {                           // ブラウザから送られた情報
    "studentId":   "tl000000",
    "studentName": "福大　太郎",
    "answer": {
      "q01": "HTML",
      "q02": "JSON",
      "q03": "辞書型",
      "q04": ["Python", "JavaScript"],
      "q05": "感想の自由記述"
    },
    "laptime": {                        // 各問の解答時間（秒, 小数3桁）
      "q01": 3.210, "q02": 5.004, "q03": 4.120, "q04": 6.330, "q05": 2.500
    }
  },
  "server": {                           // サーバ側で生成した情報
    "saiten":  { "q01": true, "q02": true, "q03": true, "q04": true, "q05": true },
    "correct": 5,                       // 正解数（trueの個数）
    "date":    "2026-06-12 13:10:00"    // 採点日時（文字列）
  }
}
```

> 注：`readMongoDB()` はブラウザへ返す前に `_id` を削除し、`date`/`server.date` が
> datetime 型なら文字列へ変換する。したがってブラウザ側が受け取るのは上記から
> `_id` を除いた純粋なJSONとなる。

### 1-4. 通信インタフェース

#### ① index.html ⇄ saiten_server3.py（採点）

- メソッド/URL：`POST ../../api/saiten`
- Content-Type：`application/json`
- リクエストボディ（ブラウザ→サーバ）：
  ```json
  {
    "studentId": "tl000000",
    "studentName": "福大　太郎",
    "answer": { "q01": "HTML", "q02": "JSON", "q03": "辞書型",
                "q04": ["Python","JavaScript"], "q05": "感想" },
    "laptime": { "q01": 3.21, "q02": 5.0, "q03": 4.1, "q04": 6.3, "q05": 2.5 }
  }
  ```
- レスポンス（サーバ→ブラウザ）：問ごとの正誤（真偽値）
  ```json
  { "q01": true, "q02": true, "q03": false, "q04": true, "q05": true }
  ```

#### ② show_dbdata.html / show_dbdata2.html ⇄ saiten_server3.py（全件取得）

- メソッド/URL：`POST ../../api/getdata`
- Content-Type：`application/json`
- リクエストボディ：`{ "keyword": "" }`（現状サーバ側はkeywordを未使用）
- レスポンス：全レコードのJSON配列（`1-3` の構造から `_id` を除いたもの）
  ```json
  [ { "client": {...}, "server": {...} }, { "client": {...}, "server": {...} }, ... ]
  ```

---

## 2. 設問3：検索・分析サービス（show_dbdata2.html）

### 2-1. 実装方針

- `show_dbdata.html` をコピーして `show_dbdata2.html` を作成。
- サーバ（`saiten_server3.py`）は**変更せず**、既存の `/api/getdata` で全件取得 →
  ブラウザ側JavaScriptで検索・集計する方式（取得結果は1度だけ取りに行きキャッシュ）。
- 実装した機能（設問3の例より3種）：
  1. **ワード検索（標準）**：学籍番号・氏名に対する部分一致検索。
  2. **検索対象の絞り込み（高機能版）**：「学籍番号だけ」「名前だけ」「全問正解者だけ」を選択可能。
  3. **早打ちマックランキング**：
     - 5問合計の解答時間が短い順 上位10人
     - 指定した1問の解答時間が短い順 上位10人

### 2-2. 処理の要点（コード解説）

- `fetchAllRecords()`：`/api/getdata` を1回だけ呼び、全レコードを `allRecords` にキャッシュ。
- `wordSearch(records, target, keyword)`：
  - `target` が `fullcorrect` のとき `server.correct === 5` で絞り込み（キーワード併用可）。
  - それ以外はキーワードの部分一致（`studentId` / `studentName` / 両方）。
- `rankByTotalTime(records)`：`client.laptime` の q01〜q05 がすべて数値の記録だけ合計し、昇順ソート → 上位10件。
- `rankByOneTime(records, qnum)`：指定問の laptime を昇順ソート → 上位10件。
- `renderTable()`：結果をHTMLの `<table>` として描画。正解数5の行は薄緑で強調、該当0件時はメッセージ表示。
- 旧データに `laptime` が無い等の欠損があってもクラッシュしないようガード（`typeof ... === "number"` など）を入れている。

### 2-3. 実行手順

```bash
cd ~/ie/t2/7show_dbdata/
python3 saiten_server3.py          # 採点サーバ起動（Serving on port 3000...）
# ブラウザで show_dbdata2.html を開き、モードを選んで SUBMIT
```

### 2-4. 画面コピー貼り付け欄（レポート提出時に各自で挿入）

- [ ] 全件表示の画面コピー
- [ ] ワード検索（学籍番号だけ／名前だけ）の検索結果画面コピー
- [ ] 全問正解者だけ の検索結果画面コピー
- [ ] 早打ちランキング（5問合計）上位10人の画面コピー
- [ ] 早打ちランキング（1問）上位10人の画面コピー
- ※エラーが取れない場合は、プログラムとエラー画面のコピーを掲載すること。

---

## 3. 参考：show_dbdata2.html 全文（提出用に転記可）

> ※実ファイルは `~/ie/t2/7show_dbdata/show_dbdata2.html`。内容はそちらを参照。
> Claude Desktop に貼る場合は、当該ファイルの中身をここに貼り付けてください。
