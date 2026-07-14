A = [list(map(int, input().split())) for _ in range(3)]

count = 0

for i in range(6):
    for j in range(6):
        for k in range(6):
            a = A[0][i]
            b = A[1][j]
            c = A[2][k]

            if sorted([a,b,c]) == [4,5,6]:
                count += 1
print(count/216)