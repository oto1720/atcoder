# 関数の実装を記述するコードセル
# 関数はdecode_url，split_query_paramsの両方を記述せよ．

def decode_url(s):
    d = b""
    i = 0

    while i < len(s):
        if s[i] == "%":
            hex_str = s[i+1] + s[i+2]
            d += bytes.fromhex(hex_str)
            i += 3
        elif s[i] == "+":
            d += b" "
            i += 1
        else:
            d += s[i].encode("utf-8")
            i += 1
    return d.decode("utf-8")


def split_query_params(query_string):
    params = {}

    if query_string == "":
        return params
    
    pairs = query_string.split("&")

    for pair in pairs:
        if "=" in pair:
            eq_index = pair.index("=")
            key = pair[:eq_index] 
            value = pair[eq_index+1:]
            params[key] = decode_url(value)
        else:
            params[pair] = ""    
    return params





qstr1 = "q1=abc&q2=3&q3="
qstr2 = "q1=%E5%AE%9F%E9%A8%93%20B&q2=3&q3="    # q1=実験 B

# 辞書型で上記のようなパラメータ内容が表示されることを確認
# qstr2の方は日本語文字列が含まれていることを確認する
print(split_query_params(qstr1))
print(split_query_params(qstr2))