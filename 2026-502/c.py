S = input()

count = 0
for i in range(len(S)):
    for j in range(i+1,len(S)+1):
        substring = S[i:j]
        if len(substring) == 1:
            count += 1
        elif all(substring[k] != substring[k+1] for k in range(len(substring)-1)):
            count += 1
print(count % 998244353 )



