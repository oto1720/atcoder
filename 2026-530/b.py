T = int(input())

for _ in range(T):
    x1, y1, r1, x2, y2, r2 = map(int, input().split())

    dx = x1 - x2
    dy = y1 - y2

    d2 = dx * dx + dy * dy
    min_d2 = (r1 - r2) ** 2
    max_d2 = (r1 + r2) ** 2

    if min_d2 <= d2 <= max_d2:
        print("Yes")
    else:
        print("No")