N,M = map(int,input().split())

F = list(map(int,input().split()))

#質問1
if len(F) == len(set(F)):
    print("Yes")
else:
    print("No")

#質問2
if set(F) == set(range(1,M+1)):
    print("Yes")
else:
    print("No")

