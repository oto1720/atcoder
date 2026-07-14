# クラスの実装を記述するコードセル
import time

class Stopwatch:

    _start: float   # 計測開始時刻を記録するフィールド
    _running: bool  # 計測中を表すフィール
    _count:float

    def __init__(self) -> None:
        self._start = 0.0         # 初期化時はゼロに設定
        self._running = False   # 初期化時は未計測なのでFalse
        self._count = 0.0
    
    def start(self):
        self._running = True        # 計測中を表すTrueを設定
        self._start = time.time()   # 計測開始時刻を設定
    
    def stop(self):
        self._running = False       # 計測を停止したのでFalseを設定
        end = time.time()
        self._count += end - self._start
        self._start = 0.0
    
    def is_running(self) -> bool:
        return self._running        # 計測中かどうかを示すフィールドを返却
    
    def elapsed(self) -> float:
        if self._running:
            return self._count + (time.time() - self._start)
        
        return self._count
    
    
    def reset(self):
        self._running = False
        self._count = 0.0
        self._start = 0.0
    
    def restart(self):
        self.reset()
        self.start()

    
# 動作確認用コードセル
import time

sw = Stopwatch()    # Stopwatchオブジェクトの生成
print(f"(1) init: {sw.elapsed()} (running={sw.is_running()})")

sw.start()          # 計測の開始
print(f"(2) started: {sw.elapsed()} (running={sw.is_running()})")
time.sleep(1)       # 1秒スリープ
print(f"(3) sleep(1): {sw.elapsed()} (running={sw.is_running()})")
sw.stop()           # 計測の停止
print(f"(4) stopped: {sw.elapsed()} (running={sw.is_running()})")
time.sleep(1)       # 1秒スリープ
print(f"(5) sleep(1): {sw.elapsed()} (running={sw.is_running()})")
sw.start()          # 計測の再開
time.sleep(1)       # 1秒スリープ
print(f"(6) resume: {sw.elapsed()} (running={sw.is_running()})")
sw.restart()        # 計測結果をリセットした上で再度開始
print(f"(7) restarted: {sw.elapsed()} (running={sw.is_running()})")
time.sleep(1)       # 1秒スリープ
print(f"(8) sleep(1): {sw.elapsed()} (running={sw.is_running()})")
sw.reset()          # 計測結果のリセット
print(f"(9) reset: {sw.elapsed()} (running={sw.is_running()})")

#試問用コードセル
def com(sw, c):
    if   c=="c": print(round(sw.elapsed()),end="")
    elif c=="t": time.sleep(1)
    elif c=="1": sw.start()
    elif c=="2": sw.stop()
    elif c=="3": sw.restart()
    elif c=="4": sw.reset()
    
print('{:09o}'.format(0x49408))
sw = Stopwatch()
for c in "c1ctc2ctc1tc3ctc4c": com(sw, c)
print()