# 課題1-4 URLパスによる処理の振り分け
import json
from http.server import HTTPServer, BaseHTTPRequestHandler

def decode_url(s: str) -> str:
    result = bytearray()
    i = 0
    while i < len(s):
        if s[i] == "%":
            #バイト変換
            result.append(int(s[i+1:i+3],16))
            i += 3
        else:
            result.append(ord(s[i]))
            i += 1
    
    return result.decode("utf-8")


def split_query_params(q: str) -> dict[str, str]:
    result = {}
    if q == "":
        return result
    
    for pair in q.split('&'):
        if '=' in pair:
            key,value = pair.split('=',1)
        else:
            key,value = pair,""
        result[decode_url(key)] = decode_url(value)
    
    return result


class UrlTextHTTPRequestHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        #パスとクエリ
        if '?' in self.path:
            path, query = self.path.split('?')
        else:
            path = self.path
            query = ''
        
        if path == '/api/hello':
            response_data = 'プレーンテキストでこんにちは'.encode("utf-8")

            self.send_response(200)
            self.send_header('Content-type', 'text/plain;charset=utf-8')
            self.send_header('Content-length', f"{len(response_data)}")
            self.end_headers()
            self.wfile.write(response_data)
            
        elif path == '/api/echo':
            d = split_query_params(query)
            response_data = json.dumps(d,ensure_ascii=False).encode('utf-8')

            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Content-length', f"{len(response_data)}")
            self.end_headers()
            self.wfile.write(response_data)

        else:
            self.send_error(404)
        
            

        
    




##########################################################
# 以下，サーバプログラムのメイン処理になるので，変更しないこと
def run():
    server_address = ('localhost', 3000)
    httpd = HTTPServer(server_address, UrlTextHTTPRequestHandler)

    try:
        print("Serving on port 3000...")
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
        print("Server stopped.")


run()
