# 関数の実装を記述するコードセル
def split_query_params(q:str) -> dict[str, str]:
    params = {}

    departs = q.split("&")

    for depart in departs:
        key,value = depart.split("=",1)    
        params[key] = value

    
    return params

def join_query_params(params:dict[str,str]):
    departs = []

    for key, value in params.items():
        departs.append(f"{key}={value}")

    return "&".join(departs)


# 動作確認用コードセル
qstr = "q1=abc&q2=3&q3="
# このパラメータは分解すると，
# q1=abc
# q2=3
# q3=
# （q3は空文字列）となる

# 辞書型で上記のようなパラメータ内容が表示されることを確認
print(split_query_params(qstr))

# 区切って結合，つまり元のqstrと同じ文字列が表示されることを確認
print(join_query_params(split_query_params(qstr)))