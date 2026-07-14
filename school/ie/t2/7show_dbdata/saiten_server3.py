# テーマ2採点サーバーサンプルプログラム
# 資料2-4 用

from http.server import HTTPServer, BaseHTTPRequestHandler
import json
from datetime import datetime
from ieb_dbclient import IebDbClient

# URL_PATH = "/api/saiten"    # 応答するURLパス
OUT_MONGO = "ieb_test"      # 出力先MongoDBのcollection名
ANS_FILE = "answer.json"    # 正解データファイル
OUT_FILE = "data.txt"       # 出力先ファイル名


class JsonPostHTTPRequestHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        # QueryStringを取り出す
        qsplit = self.path.split("?")
        path = qsplit[0]
        content_len = int(self.headers.get("Content-length"))
        request_body = self.rfile.read(content_len).decode("utf-8")

        # request_bodyのJSONを辞書型に変換
        d = json.loads(request_body)

        match path:
            case "/api/saiten":
                # 採点する
                result = self.saiten(d)

                # 出力用のレコード文字列を生成し、出力する
                record = self.makeRecord(d, result)
                self.write2textfile(record)     # テキストファイルに出力する場合
                self.write2MongoDB(record)      # MongoDBに出力する場合

                # 採点結果をレスポンス送信する
                response_data = json.dumps(result).encode("utf-8")
                self.send200(response_data)

            # 課題2-7の機能
            case "/api/getdata":
                # DBサーバから、全ての登録情報を読み出す
                records = self.readMongoDB()

                # ブラウザにレスポンスする
                response_data = json.dumps(records).encode("utf-8")
                self.send200(response_data)
            
            case _:
                self.send_error(404)
       
    #----------------------------------------------------------------
    def saiten(self, d:dict) -> dict:
        # 採点処理
        #   IN:     q:入力値
        #   OUT:    result:採点結果

        # 正解データの読み込み
        answer = {}
        with open(ANS_FILE, mode="rt") as f:
            answer = json.load(f)

        # 採点対象の解答（client側のanswer項）を取り出す
        ans = d["answer"]

        # レスポンス用正解・不正解情報の作成
        # 問題番号に対して真偽値で正解・不正解を表す辞書型とする
        # 問4は完全解答としている
        # 問5は感想ということで，空じゃなければ正解とする
        result = {
            "q01": ans["q01"] == answer["q01"],
            "q02": ans["q02"] == answer["q02"],
            "q03": ans["q03"] == answer["q03"],
            # 問4は完全解答（順不同で全要素が一致するか）
            "q04": sorted(ans["q04"]) == sorted(answer["q04"]),
            # 問5は感想なので、空文字でなければ正解
            "q05": ans["q05"] != "",
        }
        return result

    #----------------------------------------------------------------
    def makeRecord(self, q:dict, result:dict)->dict:
        # テキストファイルやDBに保存する形式のレコードに変換する
        #   IN:     q:クライアントからの情報、  result:採点結果
        #   OUT:    record:出力用のレコード

        # DB構造の1レコードを生成する
        #   client項: ブラウザから送られてきた情報（studentId, studentName, answer, laptime）
        #   server項: サーバ側で生成した情報（採点結果, 正解数, 日時）
        record = {
            "client": q,
            "server": {
                "saiten": result,
                "correct": sum(result.values()),   # Trueの数 ＝ 正解数
                "date": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            },
        }

        return record

    #----------------------------------------------------------------
    def write2textfile(self, record:dict)->None:
        # テキストファイルに recordをJSON形式で書き込む
        #   IN:     record:書き込みレコード      


        # recordをJSON文字列にして1行追記する
        with open(OUT_FILE, mode="at") as f:
            f.write(json.dumps(record, ensure_ascii=False) + "\n")


    #----------------------------------------------------------------
    def write2MongoDB(self, record:dict)->None:
        # MongoDBにrecordをJSON形式で書き込む
        #   IN:     record:書き込みレコード

        # with文を使うと使用終了後のcloseが自動で行われる
        # insert_one が record に date(登録日時)・exec_uid を付加して登録する
        with IebDbClient(db_name=OUT_MONGO) as client:
            client.insert_one(record)

    #----------------------------------------------------------------
    def readMongoDB(self)->list:
        # MonogDBから全レコードを読み出す。
        #　 なお、'_id'フィールドは削除する
        # 　また、'date', 'server.date'フィールドがdate型の場合文字列に変換する

        records = []
        with IebDbClient(db_name=OUT_MONGO) as client:
            records =  client.find_all()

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

    #----------------------------------------------------------------
    def send200(self, response_data:str)->None:
        # 200レスポンス処理
        #   IN:     response:レスポンス値

        self.send_response(200)
        self.send_header("Content-type", "application/json")
        self.send_header("Content-length", f"{len(response_data)}")
        self.end_headers()
        self.wfile.write(response_data)


 #----------------------------------------------------------------
def run():
    server_address = ('localhost', 3000)
    httpd = HTTPServer(server_address, JsonPostHTTPRequestHandler)

    try:
        print("Serving on port 3000...")
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        print("Server stopped.")


run()
