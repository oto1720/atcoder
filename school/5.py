# 課題1-5 JSONデータの受け取り
from http.server import HTTPServer, BaseHTTPRequestHandler
import json

OUT_FILE = "data.txt"   # 出力先ファイル名

class JsonPostHTTPRequestHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        content_len = int(self.headers.get("Content-length"))

        request_body = self.rfile.read(content_len).decode("utf-8")

        # request_bodyをファイルに書き込む
        with open(OUT_FILE, mode="at") as f:
            print(request_body, file=f)

        data = json.loads(request_body)
        student_name = data["student_name"]
        student_grade = data["student_grade"]

        message = f"こんにちは！{student_grade}年生の{student_name}さん！"
        response_data = message.encode("utf-8")

        self.send_response(200)
        self.send_header("Content-type", "text/plain; charset=utf-8")
        self.send_header("Content-length", str(len(response_data)))
        self.end_headers()
        self.wfile.write(response_data)


##########################################################
# 以下，サーバプログラムのメイン処理になるので，変更しないこと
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
