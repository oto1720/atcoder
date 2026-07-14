詳細設計書
情報工学実験B テーマ3 自由課題 詳細設計書
小テストシステムの改善・機能拡張

0. 本書の位置づけ
本書は、要件定義書で定めた機能要件（F-T1〜F-K3）を、配布された現行コードに対する具体的な実装方針へ落とし込む文書である。要件定義書が「何を・なぜ作るか」を定めたのに対し、本書は「どのファイルの・どの関数を・どう変更するか」を定める。
0.1 設計の前提（現行コードベースの把握）
配布コードを読み解いた結果、現行システムは以下で構成される。

exam.html … 解答フォーム（学籍番号・氏名・問1〜5）。インラインの <script> 内に handleClick()／handleSubmit() を持つ。送信は fetch で ../api/saiten へ POST。
saiten_server.py … http.server ベースの採点サーバ。/api/hello(GET)、/api/saiten(POST)、/api/getdata(POST) を提供。採点結果を data.txt と MongoDB（ieb_dbclient）の両方へ保存。
index.html … トップページの雛形。exam.html と showDbData.html へのリンクのみ。タイトル未設定（**タイトルを設定せよ**）。
mystyle.css … コンテナ余白・問題文フォント・入力欄装飾・ラジオ装飾、および .hide { display:none } を定義。
myscript.js … 空（本設計で中身を定義する）。
answer.json / data.txt … 正解データ／テキスト保存先。

重要な発見（設計の起点）：CSS にすでに .hide クラスが存在する。これは「問題を1問ずつ表示し、不要な問題を隠す」=1問ずつの単線ナビゲーションを想定した布石とみなせる。要件定義書の「単線設計」「前・次ボタン」(F-E2) はこの .hide を活用して実現するのが自然であり、本設計の中心方針とする。


1. システムアーキテクチャ詳細
1.1 構成図

1.2 ファイル・モジュール構成と責務
ファイル
区分
責務
本設計での変更
index.html
画面
トップ。各画面への導線
タイトル設定・カード型リンク化（F-T1,2）
exam.html
画面
出題・解答・採点結果表示
1問表示化・タイマー・進捗バー・自信度・結果パネル追加
showDbData.html
画面
解答履歴・弱点分析
一覧整形・検索・自分履歴・分析追加
rank.html
画面
ランキング
新規作成
myscript.js
ロジック
API通信・タイマー・進捗・描画の共通処理
空→実装（インラインJSを集約）
mystyle.css
装飾
全画面スタイル
進捗バー・カード・結果UI等を追記
saiten_server.py
サーバ
採点・保存・履歴提供
レコードに日時・所要時間・自信度を追加
answer.json
データ
正解
変更なし（必要なら問題追加時に更新）

1.3 通信方式・ルーティング
クライアントは相対パス ../api/... で fetch する。サーバは絶対パス /api/... を do_GET / do_POST の match path で振り分ける。両者を繋ぐルーティング（リバースプロキシまたは配信構成）は deploy.sh 側の前提とし、本設計では既存の到達性を維持する。
データ形式は全て JSON（Content-Type: application/json）。文字コードは UTF-8。

設計判断：新機能（履歴・ランキング・弱点分析）はいずれも既存の /api/getdata が返す全レコードからクライアント側で集計して実現する方針を基本とする。理由は、サーバ改修を最小化し（採点ロジックに影響を与えず）、表示要件の変更に画面側だけで追従できる疎結合を保つため。サーバ集計が必要になった場合の拡張余地は 2.2 に示す。


2. API詳細設計
2.1 既存API（現状の仕様を明文化）
(1) GET /api/hello — 疎通確認 | 項目 | 内容 | | :-- | :-- | | リクエスト | なし | | レスポンス | text/plain の文字列 | | 現状の戻り値 | "ようこそテーマ5"（※テーマ5の残骸。4.4で修正対象） |

(2) POST /api/saiten — 採点・記録

リクエストボディ（現行）:

{

  "studentId": "tl000000",

  "studentName": "福大 太郎",

  "answer": {

    "q01": "HTML",

    "q02": "JSON",

    "q03": "辞書型",

    "q04": ["Python", "JavaScript"],

    "q05": "感想テキスト"

  }

}

レスポンス（現行）= 保存レコードそのもの:

{

  "client": { "studentId": "...", "studentName": "...", "answer": { ... } },

  "server": {

    "saiten": { "q01": true, "q02": true, "q03": true, "q04": false, "q05": true },

    "correct": 4

  }

}

採点規則：q01〜q03 は完全一致、q04 は集合一致（順不同・完全解答）、q05 は非空なら正解。correct は真の数の合計（最大5）。

(3) POST /api/getdata — 全履歴取得 | 項目 | 内容 | | :-- | :-- | | リクエストボディ | 任意（現状は本文を読むが内容は未使用） | | レスポンス | レコード配列 [ {client, server}, ... ]。_id は除去、date 系は文字列化 |
2.2 拡張API設計
(A) POST /api/saiten（拡張） — リクエストに計測値を追加

{

  "studentId": "tl000000",

  "studentName": "福大 太郎",

  "answer": { ... },

  "confidence": { "q01": 80, "q02": 50, "q03": 90, "q04": 30, "q05": 100 },

  "elapsedMs": 132000,

  "lapMs": { "q01": 12000, "q02": 41000, "q03": 18000, "q04": 35000, "q05": 26000 }

}

追加3項目はいずれも 任意（後方互換）。未送信でも既存の採点は成立する。サーバはこれらを client 配下にそのまま保存し、server.date（採点日時）を付与する（4.2参照）。

(B) POST /api/ranking（任意・将来拡張） — サーバ側集計版 クライアント集計で性能・件数に問題が出た場合のみ追加する。/api/getdata の全件取得を、学籍番号でグルーピングし correct 合計・平均所要時間でソートした配列を返す。本課題範囲では未実装（Could）。
2.3 ステータスコード設計
コード
条件
200
正常（既存 send200）
400
リクエストJSONが不正・必須項目欠落（追加）
404
未定義パス（既存 send_error(404)）
500
採点・保存中の例外（追加：try/except で捕捉）



3. データ設計
3.1 正解データ answer.json
{

  "q01": "HTML",

  "q02": "JSON",

  "q03": "辞書型",

  "q04": ["Python", "JavaScript"]

}

q05 は採点上「非空か」のみ判定するため正解キーを持たない。
q04 は配列。サーバ側で set() 比較するため順序非依存。
3.2 解答レコード（拡張後スキーマ）
保存・取得される1レコードの完全形を以下に定義する。太字が本設計で追加する項目。

{

  "client": {

    "studentId": "tl000000",

    "studentName": "福大 太郎",

    "answer": { "q01": "...", "q02": "...", "q03": "...", "q04": ["..."], "q05": "..." },

    "confidence": { "q01": 80, "...": "..." },   // ★追加（任意）

    "elapsedMs": 132000,                         // ★追加（任意）

    "lapMs": { "q01": 12000, "...": "..." }       // ★追加（任意）

  },

  "server": {

    "saiten": { "q01": true, "q02": false, "...": "..." },

    "correct": 4,

    "date": "2026-06-26 14:30:00"                // ★追加（採点日時）

  }

}
3.3 永続化
data.txt：1行1レコードのJSON追記（write2textfile）。バックアップ・ローカル確認用。
MongoDB ieb_test.t3：主たる履歴ストア（write2MongoDB）。getdata の読み出し元。
3.4 集計データの導出（クライアント側）
/api/getdata の配列 records から各画面が以下を導出する。サーバには集計テーブルを持たせない。

導出物
算出方法
使用画面
自分の履歴
records.filter(r => r.client.studentId === me)
履歴
ランキング
学籍番号でグループ化し server.correct 最大値（または合計）でソート
ランキング
正答率（全体平均）
問題ごとに saiten[qid]===true の割合
採点結果・分析
弱点（自分）
自分のレコードで問題ごとの誤答率を集計し降順
履歴・分析
ゴースト（自己ベスト）
自分の最小 elapsedMs のレコードの lapMs
小テスト



4. サーバ側詳細設計（saiten_server.py）
4.1 クラス構造
SaitenHTTPRequestHandler(BaseHTTPRequestHandler) を維持。ルーティングは do_GET / do_POST 内の match path を踏襲する。
4.2 メソッド仕様
メソッド
区分
仕様
変更
do_GET
既存
/api/hello のみ応答
戻り文言の修正（4.4）
do_POST
既存
/api/saiten・/api/getdata を振り分け
try/except 追加（2.3）
saiten(d)
既存
answer辞書を採点し {saiten, correct} を返す
変更なし
make_record(q, result)
既存
{client:q, server:result} を生成
server.date を付与（下記）
write2textfile / write2MongoDB
既存
二重保存
変更なし
readMongoDB
既存
全件取得・_id除去・date文字列化
変更なし（date付与により有効化）
send200 / send_error
既存
応答送信
send400/send500 追加（任意）


make_record の修正設計：現状は日時を付与していないため履歴の時系列整列ができない。採点時刻を server.date に追加する。

make_record(q, result):

    result["date"] = datetime.now()      # ★追加：採点日時を server 側に持たせる

    return { "client": q, "server": result }

readMongoDB は既に server.date の datetime→文字列変換に対応しているため、付与するだけで履歴の日時表示・整列が成立する（既存実装との整合がとれた最小修正）。
4.3 採点ロジック詳細（現行の明文化）
q01〜q03：d.get(qid) == answer.get(qid)（文字列完全一致）
q04：set(d.get("q04",[])) == set(answer.get("q04",[]))（集合一致＝部分点なし）
q05：d.get("q05","") != ""（感想は非空で正解）
correct = sum(result.values())（True=1として合計、最大5）

q04 を部分点化したい場合は集合の積／和から正答率を算出する設計に拡張できるが、要件外（Could）。本課題では現行の完全一致を維持する。
4.4 修正が必要な箇所（テーマ流用の残骸・不足）
箇所
現状
修正方針
理由
/api/hello の戻り値
"ようこそテーマ5"
"ようこそテーマ3"
テーマ表記の不整合
OUT_COL
"t5"
"t3"
出力コレクション名の不整合
make_record の日時
付与なし
server.date を付与
履歴整列・表示に必須
例外処理
なし
POST処理を try/except で保護
不正JSON送信でのサーバ停止防止（非機能：信頼性）



5. クライアント側詳細設計
5.1 ファイル分割方針
現在 exam.html のインライン <script> にロジックがある。これを myscript.js へ集約し、各HTMLから <script src="myscript.js" defer></script> で読み込む。理由は、index/exam/history/rank で共通する API 通信・描画処理を再利用し、保守性（非機能要件）を確保するため。
5.2 myscript.js モジュール設計
責務ごとに関数を定義する。グローバル汚染を避けるため名前空間オブジェクト App 配下に置く方針とする。

区分
関数
仕様
通信
apiGet(path)
GET し text/json を返す。失敗時は例外を投げる
通信
apiPost(path, body)
JSON を POST し JSON を返す。失敗時リトライ可（F-C／信頼性）
出題制御
initExam()
問題divを取得し1問目以外に .hide を付与、進捗・タイマー初期化
出題制御
goNext() / goPrev()
現在問の .hide を切替え、進捗バーとラップ計測を更新（F-E2,3,6）
計測
Timer.start() / Timer.elapsed()
開始時刻を保持し経過msを返す。右上表示を1秒間隔で更新（F-E4）
計測
Lap.mark(qid)
設問離脱時に所要msを記録（F-E6）
入力
collectAnswers()
フォームから answer/confidence/elapsedMs/lapMs を組み立てる
送信
handleSubmit(event)
collectAnswers()→apiPost('/api/saiten')→renderResult()
描画
renderResult(record)
採点結果パネルを描画（スコア・正誤・所要時間・正答率）（F-R1〜4）
履歴
renderHistory(records, me)
履歴一覧・検索・自分絞り込み・弱点分析を描画（F-H1〜4）
順位
renderRanking(records)
集計しランキング描画（F-K1）

5.3 画面別詳細設計
(1) index.html（F-T1, F-T2）

<title> を「実験B 小テストシステム」等に設定。
既存の <ul><li> リンクをカード型へ。各カードは見出し＋一言説明＋遷移リンク。

[小テストを受ける]  exam.html   …「全5問。所要時間とスコアがその場でわかる」

[解答履歴を見る]    showDbData  …「過去の解答と弱点を確認」

[ランキング]        rank.html   …「正答率で自分の立ち位置を確認」

DOM 例：<div class="card-grid"><a class="card" href="exam.html">…</a>…</div>（スタイルは mystyle.css に .card-grid .card を追加）。

(2) exam.html（F-E1〜E7, F-R1〜R4）

構造の再設計：現行は全問同時表示。これを「1問ずつ表示＋前後ナビ」へ変更する（.hide を活用）。固定ヘッダに進捗とタイマーを置く。

┌────────────────────────────────────┐

│ 進捗バー [■■■□□] 3/5    ⏱ 02:11   │ ← 常時表示（sticky）

├────────────────────────────────────┤

│ 回答者情報（最初のステップで入力）   │

│ (3) Pythonで…辞書型を選べ           │ ← q03-div 以外は .hide

│   ○辞書型  ○リスト型  ○Set型        │

│   自信度 [――――●―] 70%             │ ← F-E5

│   [← 前へ]            [次へ →]      │ ← F-E2

└────────────────────────────────────┘

要素
id / name
役割
対応関数
進捗バー
#progress
解答進捗の可視化
goNext/goPrev
タイマー
#timer
経過時間表示
Timer
問題ブロック
#q01-div〜#q05-div
1問ずつ表示
.hide 切替
自信度
#conf-q0X（range）
各問の自信度
collectAnswers
前/次
#btn-prev #btn-next
ステップ移動
goPrev/goNext
送信
#btn-submit（最終問のみ表示）
採点要求
handleSubmit
結果パネル
#result-panel（初期 .hide）
採点結果表示
renderResult


採点結果（F-R1〜R4）：送信後 alert をやめ、フォームを .hide、#result-panel を表示する。

スコア 4 / 5            所要時間 02:11（平均 02:40）

(1) ✔ HTML

(2) ✔ JSON

(3) ✔ 辞書型

(4) ✘ あなた:Python / 正解:Python,JavaScript   〔ヒント: 軽量言語をすべて〕

(5) ✔ 記入あり

[もう一度]  [履歴を見る]  [トップへ]

ヒント・解説（F-R4）は問題IDに対応する静的辞書をクライアントに持つ（サーバの正解は露出させない範囲で、誤答時のみ表示）。

(3) showDbData.html → 履歴・分析（F-H1〜H4）

ロード時に apiPost('/api/getdata') で全件取得 → renderHistory(records, me)。
表構成：日時 / 学籍番号 / 氏名 / スコア / 所要時間。server.date 降順で表示（4.2の日時付与が前提）。
検索（F-H3）：学籍番号・氏名の部分一致でフィルタ。
自分履歴（F-H2）：学籍番号入力で自分のみ抽出。
弱点分析（F-H4）：自分のレコードを問題ごとに集計し誤答率の高い順に提示（例「問4の誤答率 60%」）。

(4) rank.html（F-K1）

apiPost('/api/getdata') → renderRanking(records)。
集計：学籍番号でグループ化、各人の最高 correct（同点は最小 elapsedMs）で順位付け。
表示：順位 / 氏名 / スコア / ベストタイム。自分の行をハイライト。
5.4 CSS追加方針（mystyle.css）
既存の .hide を活用しつつ、.progress／.progress-bar／#timer／.card／.card-grid／.result-row.correct／.result-row.wrong／.rank-me を追加する。配色は可読性重視（背景と問題文のコントラスト確保）で、要件の「殺風景の解消」(課題5)に対応。


6. 主要処理フロー（シーケンス）
6.1 解答送信〜採点〜結果表示

6.2 履歴・ランキング取得



7. エラー処理・例外設計
事象
検知箇所
振る舞い
通信失敗（fetch例外）
apiPost
入力保持のうえ再送ボタン提示（信頼性／F-E7関連）
不正JSON受信
do_POST
400 応答（try/except）。サーバは停止させない
未解答での送信
handleSubmit 前
未解答ステップへ誘導し送信中断（F-E7・Nielsen⑤）
DB接続失敗
write2MongoDB
data.txt への保存は継続（二重化の利点）。ログ出力
履歴0件
renderHistory/Ranking
「履歴がありません」を表示（空状態の明示）



8. 実装ステップと対応要件
要件定義書のマイルストーン（M1〜M4）に、本設計の作業単位を割り付ける。各ステップは前ステップに依存せず単体で動作確認できる順に並べた。

順
作業
対象ファイル
対応要件
1
インラインJSを myscript.js へ移設、apiGet/apiPost 整備
exam.html, myscript.js
保守性（土台）
2
サーバ修正（hello文言・t3・server.date・例外処理）
saiten_server.py
F-H1の前提, 信頼性
3
トップのカード化・タイトル設定
index.html, mystyle.css
F-T1, F-T2（M1）
4
1問表示化・進捗バー・タイマー・前後ナビ
exam.html, myscript.js
F-E2,3,4（M1）
5
採点結果パネル（alert廃止）・ヒント
exam.html, myscript.js
F-R1〜4（M2）
6
履歴整形・検索・自分履歴
showDbData.html, myscript.js
F-H1〜3（M2）
7
自信度スライダー・弱点分析
exam.html, showDbData.html
F-E5, F-H4（M3）
8
ランキング画面
rank.html, myscript.js
F-K1（M3）
9
（余力）ゴースト・レーティング・AI類似出題
各所＋API拡張
F-E6, F-K2,3, F-H5（M4）


設計上の一貫性：ステップ1・2を「土台修正」として先に置くことで、以降の機能追加が共通基盤（API通信・日時付き履歴）の上に積み上がる構造になる。どのステップで開発を止めても、それ以前の成果が単体で評価可能（要件定義書のMVP方針と整合）。



