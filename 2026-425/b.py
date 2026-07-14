H,W = map(int,input().split())
S = [input() for i in range(H)]

answer = 0

for h1 in range(H):
    for h2 in range(h1,H):
        for w1 in range(W):
            for w2 in range(w1,W):
                for i in range(h1,h2+1):
                    for j in range(w1,w2+1):
                        xi = h1 + h2 - i
                        xj = w1 + w2 - j

                        if S[i][j] != S[xi][xj]:
                            break
                    else:
                        continue
                    break
                else:
                    answer += 1

print(answer)
