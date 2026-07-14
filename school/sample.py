from urllib.parse import urlparse, parse_qs

url = "http://localhost:3000/api/echo?q1=%E5%AE%9F%E9%A8%93%20B&q2=3&q3="

parsed = urlparse(url)

print("=== URLの構成要素 ===")
print(f"scheme   : {parsed.scheme}")
print(f"netloc   : {parsed.netloc}")
print(f"path     : {parsed.path}")
print(f"query    : {parsed.query}")
print(f"fragment : {parsed.fragment}")

print("\n=== クエリパラメータのデコード ===")

params = parse_qs(parsed.query, keep_blank_values=True)

for key, values in params.items():
    print(f"{key} = {values[0]}")