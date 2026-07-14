"""
テーマ3採点サーバーサンプルプログラム
依存ライブラリ ieb_dbclient (>= 0.0.3)

2024/06/14 作成：乙武
"""

from http.server import HTTPServer, BaseHTTPRequestHandler
from datetime import datetime
import json
import os

# ieb_dbclient は学校環境のライブラリ。ローカル確認時は無くても起動できるようにし、
# DBアクセス時に失敗させて data.txt フォールバックにまわす。
try:
    from ieb_dbclient import IebDbClient
except ImportError:
    IebDbClient = None
    print("[WARN] ieb_dbclient が見つかりません。DB保存は無効化し data.txt のみで動作します。")

OUT_MONGO = "ieb_test"      # 出力先MongoDBのdb名
OUT_COL = "t3"              # 出力先MongoDBのコレクション名
ANS_FILE = "answer.json"    # 正解データファイル
OUT_FILE = "data.txt"       # 出力先ファイル名

# ローカル確認用の静的配信設定
# file:// で直接開くと fetch がブロックされるため、client/ をこのサーバから配信し
# http://localhost:3000/client/index.html で動作確認できるようにする。
# （学校環境ではリバースプロキシが配信するので、この機能は使われないだけで無害）
CLIENT_DIR = os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "client"))
MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}

# 模範解答データの読み込み
with open(ANS_FILE, mode="rt") as f:
    answer = json.load(f)

# 採点サーバプログラムのHTTPハンドラ
class SaitenHTTPRequestHandler(BaseHTTPRequestHandler):
    #
    # HTTP GETリクエストへの応答定義
    # 配布段階では /api/hello のみ
    #
    def do_GET(self):
        # QueryStringを取り出す
        qsplit = self.path.split("?")
        path = qsplit[0] # URLパス部分

        match path:
            case "/api/hello":
                response_data = "ようこそテーマ3".encode("utf-8")
                self.send200(response_data, content_type="text/plain")
            case _:
                # /api/ 以外はローカル確認用の静的配信にまわす
                self.serve_static(path)

    #
    # ローカル確認用: client/ 配下の静的ファイルを配信する
    #   / または /client/ → client/index.html
    #   /client/xxx       → client/xxx
    #
    def serve_static(self, path):
        if path in ("/", "/client", "/client/"):
            path = "/client/index.html"
        if not path.startswith("/client/"):
            self.serve_game_404()
            return

        rel = path[len("/client/"):]
        file_path = os.path.normpath(os.path.join(CLIENT_DIR, rel))
        # ディレクトリトラバーサル防止（client/ の外は配信しない）
        if not file_path.startswith(CLIENT_DIR) or not os.path.isfile(file_path):
            self.serve_game_404()
            return

        ext = os.path.splitext(file_path)[1].lower()
        content_type = MIME_TYPES.get(ext, "application/octet-stream")
        with open(file_path, mode="rb") as f:
            self.send200(f.read(), content_type=content_type)

    def serve_game_404(self):
        game_path = os.path.join(CLIENT_DIR, "game.html")
        if not os.path.isfile(game_path):
            self.send_error(404)
            return
        with open(game_path, mode="rb") as f:
            data = f.read()
        self.send_response(404)
        self.send_header("Content-type", "text/html; charset=utf-8")
        self.send_header("Content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    #
    # HTTP POSTリクエストへの応答定義
    # 配布段階の応答URLは以下の通り
    # - /api/saiten :  解答の採点，記録
    # - /api/getdata : DBから解答履歴を取得
    #
    def do_POST(self):
        # QueryStringを取り出す
        qsplit = self.path.split("?")
        path = qsplit[0] # URLパス部分

        try:
            content_len = int(self.headers.get("Content-length"))
            request_body = self.rfile.read(content_len).decode("utf-8")

            # request_bodyのJSONを辞書型に変換
            try:
                d = json.loads(request_body)
            except (json.JSONDecodeError, ValueError):
                # 不正なJSONはサーバを止めず400で応答する（詳細設計2.3/4.4）
                if path != "/api/getdata":
                    self.send_error(400, "Invalid JSON")
                    return
                d = {}

            match path:
                case "/api/saiten":
                    if "answer" not in d:
                        self.send_error(400, "Missing 'answer'")
                        return

                    result = self.saiten(d["answer"])
                    record = self.make_record(d, result)

                    self.write2textfile(record)     # テキストファイルに出力する場合
                    # DB接続失敗でも data.txt への保存は済んでいるので採点は継続する
                    # （詳細設計7章: 二重化の利点／ローカル確認時はDBなしでも動く）
                    try:
                        self.write2MongoDB(record)  # MongoDBに出力する場合
                    except Exception as e:
                        print(f"[WARN] write2MongoDB failed (data.txt has the record): {e}")

                    response_data = json.dumps(record, ensure_ascii=False, default=str).encode("utf-8")
                    self.send200(response_data)

                # 課題2-7の機能
                case "/api/getdata":
                    # DBサーバから、全ての登録情報を読み出す
                    # DBに繋がらない環境（ローカル確認）では data.txt から読む
                    try:
                        records = self.readMongoDB()
                    except Exception as e:
                        print(f"[WARN] readMongoDB failed, falling back to {OUT_FILE}: {e}")
                        records = self.read_textfile()

                    # ブラウザにレスポンスする
                    response_data = json.dumps(records, ensure_ascii=False).encode("utf-8")
                    self.send200(response_data)

                case _:
                    self.send_error(404)
        except Exception as e:
            print(f"[ERROR] do_POST {path}: {e}")
            try:
                self.send_error(500, "Internal Server Error")
            except Exception:
                pass
    
    def saiten(self, d: dict) -> dict:
        # レスポンス用正解・不正解情報の作成
        # 問題番号に対して真偽値で正解・不正解を表す辞書型とする
        #   q01〜q03 : 完全一致（exact）
        #   q04      : 集合一致（set／順不同・完全解答）
        #   q06      : 順序一致（sequence／並べ替え）
        #   q05      : 感想のため採点対象外（scored:false） → result に含めない
        result = {
            "q01": d.get("q01") == answer.get("q01"),
            "q02": d.get("q02") == answer.get("q02"),
            "q03": d.get("q03") == answer.get("q03"),
            "q04": set(d.get("q04", [])) == set(answer.get("q04", [])),
            "q06": list(d.get("q06", [])) == list(answer.get("q06", [])),
        }
        return {
            "saiten": result,
            "correct": sum(result.values())   # q05除外、最大5
        }
    
    def make_record(self, q: dict, result: dict) -> dict:
        # クライアント応答用のデータに整形
        # 採点日時を server.date に付与する（履歴の時系列整列・表示に必須／詳細設計4.2）
        # MongoDBにはdatetime型で保存し、readMongoDBが読み出し時に文字列化する。
        result["date"] = datetime.now()
        return {
            "client": q,
            "server": result
        }

    def write2textfile(self, record: dict):
        # テキストファイルに recordをJSON形式で書き込む
        # datetime型はdefault=strで文字列化する
        with open(OUT_FILE, mode="at") as f:
            print(json.dumps(record, ensure_ascii=False, default=str), file=f)
    
    def write2MongoDB(self, record:dict)->None:
        # MongoDBにrecordをJSON形式で書き込む
        #   IN:     record:書き込みレコード

        if IebDbClient is None:
            raise RuntimeError("ieb_dbclient is not available")
        with IebDbClient(db_name=OUT_MONGO) as client:
            client.insert_one(record, collection=OUT_COL)
    
    def readMongoDB(self)->list:
        # MonogDBから全レコードを読み出す。
        #　 なお、'_id'フィールドは削除する
        # 　また、'date', 'server.date'フィールドがdate型の場合文字列に変換する

        if IebDbClient is None:
            raise RuntimeError("ieb_dbclient is not available")
        records = []
        with IebDbClient(db_name=OUT_MONGO) as client:
            records =  client.find_all(collection=OUT_COL)

        for r in records:
            # MongoDBのObjectIdフィールドを削除する
            if '_id' in r:
                del r['_id']

            # dateフィールドがdatetime型なら文字列に変換する
            if 'date' in r:
                if isinstance(r['date'], datetime):
                    s = r['date'].strftime("%Y-%m-%d %H:%M:%S")
                    r['date'] = s

            # r['client']['date']がdatetime型なら文字列に変換する
            if 'server' not in r: continue
            if 'date' not in r['server'] : continue
            if isinstance(r['server']['date'], datetime):
                s = r['server']['date'].strftime("%Y-%m-%d %H:%M:%S")
                r['server']['date'] = s

        return records

    def read_textfile(self) -> list:
        # ローカル確認用: data.txt（1行1レコードのJSON）から全レコードを読み出す。
        # make_record 時点で default=str により日時は文字列化済みなので変換不要。
        if not os.path.isfile(OUT_FILE):
            return []
        records = []
        with open(OUT_FILE, mode="rt") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    records.append(json.loads(line))
                except json.JSONDecodeError:
                    pass  # 壊れた行は読み飛ばす
        return records

    def send200(self, response_data: bytes, content_type="application/json"):
        self.send_response(200)
        self.send_header("Content-type", content_type)
        self.send_header("Content-length", f"{len(response_data)}")
        self.end_headers()
        self.wfile.write(response_data)


def run():
    server_address = ('localhost', 3000)
    httpd = HTTPServer(server_address, SaitenHTTPRequestHandler)

    try:
        print("Serving on port 3000...")
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        print("Server stopped.")


run()
