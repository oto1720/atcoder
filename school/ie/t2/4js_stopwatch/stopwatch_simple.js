class Stopwatch {
    // ストップウォッチのクラス
    #start_eTime;       // 計測開始時のエポックタイム(msec)
    #lap_pre_eTime;     // 前回のラップ押下時のエポックタイム(msec)
    #running;           // 動作状態    計測中：true, 停止中:false

    constructor() {
        this.#start_eTime = 0;
        this.#lap_pre_eTime = 0;
        this.#running = false;
    }

    // 状態を返す処理
    isRunning() {
        return this.#running;
    }

    // 開始ボタンを押下したときの処理
    start() {
        let ret = [];

        // stop状態の場合のみ、スタートボタン有効
        if (!this.#running) {
            let now_eTime = Date.now();
            this.#start_eTime = now_eTime;
            this.#lap_pre_eTime = now_eTime;
            this.#running = true;
            ret = [0, 0];
        }
        return ret;
    }

    // 停止ボタンを押下したときの処理
    stop() {
        let ret = [];

        // running状態の場合のみ、ストップボタン有効
        if (this.#running) {
            let now_eTime = Date.now();
            let elapse = now_eTime - this.#start_eTime;
            let lapTime = now_eTime - this.#lap_pre_eTime;
            this.#running = false;
            ret = [this.ms2s(elapse), this.ms2s(lapTime)];
        }
        return ret;
    }

    // ラップボタンを押下したときの処理
    takeALaptime() {
        let ret = [];

        // running状態の場合のみ、ラップボタン有効
        if (this.#running) {
            let now_eTime = Date.now();
            let elapse = now_eTime - this.#start_eTime;
            let lapTime = now_eTime - this.#lap_pre_eTime;
            this.#lap_pre_eTime = now_eTime;
            ret = [this.ms2s(elapse), this.ms2s(lapTime)];
        }
        return ret;
    }

    // 途中経過時間を返す
    getElapsetime() {
        let now_eTime = Date.now();
        let elapse = now_eTime - this.#start_eTime;
        let lapTime = now_eTime - this.#lap_pre_eTime;

        return [this.ms2s(elapse), this.ms2s(lapTime)];

    }

    // 秒換算し、小数点以下３桁に整形する
    ms2s(_ms) {
        return parseFloat((_ms / 1000).toFixed(3));
    }

}
