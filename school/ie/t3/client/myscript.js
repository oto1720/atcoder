/* =====================================================================
   情報工学実験B テーマ3 小テストシステム
   共通スクリプト（詳細設計書 5.2 myscript.js モジュール設計）
   名前空間 App 配下に通信・出題制御・計測・描画をまとめる。
   各ページは <body data-page="..."> で判別して自動初期化する。
   ===================================================================== */

const App = (() => {
    "use strict";

    /* 設問ID
       NAV  : 出題（ナビゲーション）順 — q05=感想を含む全6問
       SCORED: 採点対象 — q05は scored:false のため除外（最大5点） */
    const NAV_QIDS = ["q01", "q02", "q03", "q04", "q05", "q06"];
    const SCORED_QIDS = ["q01", "q02", "q03", "q04", "q06"];
    const CONF_QIDS = SCORED_QIDS;           // 自信度は採点対象の問のみ
    const TOTAL = SCORED_QIDS.length;        // = 5

    const qNum = (qid) => parseInt(qid.slice(1), 10);   // "q06" -> 6

    /* 問題→分野の対応（F-H4 分野別弱点分析用の静的辞書） */
    const CATEGORY = {
        q01: "JavaScript",
        q02: "ネットワーク",
        q03: "Python",
        q04: "JavaScript",
        q06: "ネットワーク"
    };

    /* 誤答時に表示するヒント（クライアント側静的辞書）。
       サーバの正解そのものは露出させず、考え方だけを示す（デザイン設計 4章）。 */
    const HINTS = {
        q01: "+ は片方が文字列だと左から「連結」する。数値の足し算にはならない。",
        q02: "クライアントエラーを表す 4xx 番台。「見つからない」の定番コード。",
        q03: "** は右結合。右側の 3 ** 2 を先に計算してから左の 2 の指数にする。",
        q04: "非空文字列やオブジェクト（配列）は truthy。\"0\" や [] は真側にまわる。",
        q06: "通信は「宛先を知る→道をつなぐ→要求する→受け取る→描く」の順で考える。"
    };

    /* ------------------------------------------------------------------
       通信層
       ------------------------------------------------------------------ */
    async function apiGet(path) {
        const res = await fetch(path);
        if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
        return res;
    }

    async function apiPost(path, body) {
        const res = await fetch(path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
        return res.json();
    }

    /* ------------------------------------------------------------------
       共通ユーティリティ
       ------------------------------------------------------------------ */
    function fmtTime(ms) {
        if (ms == null || isNaN(ms)) return "--:--";
        const total = Math.floor(ms / 1000);
        const m = String(Math.floor(total / 60)).padStart(2, "0");
        const s = String(total % 60).padStart(2, "0");
        return `${m}:${s}`;
    }

    function el(tag, cls, text) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    const ME_KEY = "t3.studentId";
    const ME_NAME_KEY = "t3.studentName";
    const getMe = () => localStorage.getItem(ME_KEY) || "";
    const setMe = (id) => { if (id) localStorage.setItem(ME_KEY, id); };
    const getName = () => localStorage.getItem(ME_NAME_KEY) || "";
    const setName = (name) => { if (name) localStorage.setItem(ME_NAME_KEY, name); };

    /* ------------------------------------------------------------------
       計測（タイマー・ラップ）
       ------------------------------------------------------------------ */
    const Timer = {
        startedAt: 0,
        intervalId: null,
        start(displayEl) {
            this.startedAt = Date.now();
            if (displayEl) {
                const tick = () => { displayEl.textContent = "⏱ " + fmtTime(this.elapsed()); };
                tick();
                this.intervalId = setInterval(tick, 1000);
            }
        },
        elapsed() { return Date.now() - this.startedAt; },
        stop() { if (this.intervalId) clearInterval(this.intervalId); }
    };

    /* ------------------------------------------------------------------
       並べ替え（q06 sequence）UI
       ハンドル（⠿）を持ってドラッグで入れ替える。DOMの並び順がそのまま解答。
       Pointer Events を使いマウス・タッチ両対応。ハンドルにフォーカスして
       ↑↓キーでも並べ替えられる（キーボード操作の担保）。
       ------------------------------------------------------------------ */
    const Seq = {
        list: null,
        init() {
            this.list = document.getElementById("seq-list");
            if (!this.list) return;
            this.initPointerDrag();
            this.initKeyboard();
        },

        initPointerDrag() {
            const list = this.list;
            let item = null;       // ドラッグ中の li
            let grabOffset = 0;    // li上端→ポインタの距離（掴んだ位置を保つ）

            const onMove = (e) => {
                if (!item) return;
                // 挿入位置の決定: ポインタが中心より上にある最初の兄弟の前へ
                const after = [...list.children]
                    .filter(li => li !== item)
                    .find(li => {
                        const r = li.getBoundingClientRect();
                        return e.clientY < r.top + r.height / 2;
                    }) || null;
                if (after !== item.nextElementSibling) list.insertBefore(item, after);
                // 見た目はポインタに追従（レイアウト位置との差分をtransformで）
                item.style.transform = "";
                const rect = item.getBoundingClientRect();
                item.style.transform = `translateY(${e.clientY - grabOffset - rect.top}px)`;
            };

            const onUp = () => {
                if (!item) return;
                item.classList.remove("dragging");
                item.style.transform = "";
                item = null;
                document.removeEventListener("pointermove", onMove);
                document.removeEventListener("pointerup", onUp);
                document.removeEventListener("pointercancel", onUp);
            };

            list.addEventListener("pointerdown", (e) => {
                const handle = e.target.closest(".seq-handle");
                if (!handle) return;
                e.preventDefault();   // テキスト選択・スクロールの開始を抑止
                item = handle.closest("li");
                grabOffset = e.clientY - item.getBoundingClientRect().top;
                item.classList.add("dragging");
                document.addEventListener("pointermove", onMove);
                document.addEventListener("pointerup", onUp);
                document.addEventListener("pointercancel", onUp);
            });
        },

        initKeyboard() {
            this.list.addEventListener("keydown", (e) => {
                const handle = e.target.closest(".seq-handle");
                if (!handle) return;
                const li = handle.closest("li");
                if (e.key === "ArrowUp" && li.previousElementSibling) {
                    e.preventDefault();
                    this.list.insertBefore(li, li.previousElementSibling);
                } else if (e.key === "ArrowDown" && li.nextElementSibling) {
                    e.preventDefault();
                    this.list.insertBefore(li.nextElementSibling, li);
                }
            });
        },
        order() {
            return this.list ? [...this.list.children].map(li => li.dataset.id) : [];
        },
        // 結果表示用：data-id から項目テキストを引く
        textOf(id) {
            const li = this.list?.querySelector(`li[data-id="${id}"]`);
            return li ? li.querySelector(".seq-text").textContent : id;
        }
    };

    /* ------------------------------------------------------------------
       exam.html — 1問ずつの単線ナビゲーション
       ------------------------------------------------------------------ */
    const Exam = {
        steps: [],
        index: 0,
        lapAccum: {},   // qid -> 累積滞在ms
        lapStart: 0,
        timerStarted: false,
        ghost: null,        // F-K3: { cum: NAV順の累積ms, total: 自己ベスト所要ms }
        ghostTimerId: null,

        init() {
            // 受験者情報が未入力の場合は index.html に戻す
            const savedId = getMe();
            const savedName = getName();
            if (!savedId || !savedName) {
                window.location.href = "index.html";
                return;
            }

            this.steps = NAV_QIDS
                .map(q => document.getElementById(`${q}-div`))
                .filter(Boolean);
            this.index = 0;
            this.lapAccum = {};
            this.timerStarted = false;
            NAV_QIDS.forEach(q => { this.lapAccum[q] = 0; });

            Seq.init();

            // 自信度スライダーの値表示を連動
            CONF_QIDS.forEach(q => {
                const slider = document.getElementById(`conf-${q}`);
                const out = document.getElementById(`conf-${q}-val`);
                if (slider && out) {
                    const sync = () => { out.textContent = `${slider.value}%`; };
                    slider.addEventListener("input", sync);
                    sync();
                }
            });

            // ナビゲーション
            document.getElementById("btn-prev").addEventListener("click", () => this.go(-1));
            document.getElementById("btn-next").addEventListener("click", () => this.go(1));
            document.getElementById("exam-form").addEventListener("submit", (e) => this.submit(e));

            // localStorage から受験者情報を hidden input にセット
            document.querySelector('[name="student_id"]').value = savedId;
            document.querySelector('[name="student_name"]').value = savedName;

            this.show(0);
            this.initGhost();   // 付加機能なので待たずに受験開始（失敗しても影響なし）
        },

        /* --------------------------------------------------------------
           F-K3: ゴーストレース
           自分の過去ベスト（最高スコア→最速）の lapMs を累積時間列にし、
           経過時間からゴーストの現在位置を進捗バー上のマーカーで並走表示する。
           過去データが無い／通信失敗時は何も表示しない（疎結合）。
           -------------------------------------------------------------- */
        async initGhost() {
            const me = getMe();
            if (!me) return;
            try {
                const recs = await apiPost("../api/getdata", {});
                const mine = recs.filter(r =>
                    r.client?.studentId === me &&
                    r.client?.lapMs &&
                    typeof r.client?.elapsedMs === "number");
                if (!mine.length) return;

                const best = mine.reduce((a, b) => {
                    const ca = a.server?.correct ?? 0, cb = b.server?.correct ?? 0;
                    return (cb > ca || (cb === ca && b.client.elapsedMs < a.client.elapsedMs)) ? b : a;
                });

                let acc = 0;
                this.ghost = {
                    cum: NAV_QIDS.map(q => (acc += (best.client.lapMs[q] || 0))),
                    total: best.client.elapsedMs
                };

                const label = document.getElementById("ghost-label");
                label.textContent = `GHOST ${fmtTime(this.ghost.total)}`;
                label.classList.remove("hide");
                document.getElementById("ghost-marker").classList.remove("hide");
                this.updateGhost();
                this.ghostTimerId = setInterval(() => this.updateGhost(), 1000);
            } catch (_) { /* ゴーストは無くても受験は成立する */ }
        },

        updateGhost() {
            if (!this.ghost) return;
            const t = Timer.elapsed();
            const n = NAV_QIDS.length;
            // ゴーストが解き終えた問数＋現在の問の進み具合から位置(0〜1)を出す
            let done = this.ghost.cum.findIndex(c => t < c);
            if (done === -1) done = n;
            let frac = done / n;
            if (done < n) {
                const start = done === 0 ? 0 : this.ghost.cum[done - 1];
                const span = this.ghost.cum[done] - start;
                if (span > 0) frac = (done + (t - start) / span) / n;
            }
            document.getElementById("ghost-marker").style.left =
                `${Math.min(frac, 1) * 100}%`;
        },

        stopGhost() {
            if (this.ghostTimerId) clearInterval(this.ghostTimerId);
        },

        markLap() {
            const qid = NAV_QIDS[this.index];
            this.lapAccum[qid] += Date.now() - this.lapStart;
            this.lapStart = Date.now();
        },

        show(i) {
            if (!this.timerStarted) {
                Timer.start(document.getElementById("timer"));
                this.lapStart = Date.now();
                this.timerStarted = true;
            }
            this.steps.forEach((s, idx) => s.classList.toggle("hide", idx !== i));
            this.index = i;
            this.updateProgress();
            const first = this.steps[i].querySelector("input, select, textarea, .seq-handle");
            if (first) first.focus({ preventScroll: true });
            window.scrollTo({ top: 0, behavior: "smooth" });
        },

        go(dir) {
            const next = this.index + dir;
            if (next < 0 || next >= this.steps.length) return;
            this.markLap();
            this.show(next);
        },

        updateProgress() {
            const total = this.steps.length;
            const cur = this.index + 1;
            document.getElementById("progress-bar").style.width = `${(cur / total) * 100}%`;
            document.getElementById("progress-label").textContent = `${cur} / ${total}`;
            document.getElementById("btn-prev").disabled = this.index === 0;
            const last = this.index === total - 1;
            document.getElementById("btn-next").classList.toggle("hide", last);
            document.getElementById("btn-submit").classList.toggle("hide", !last);
        },

        collect() {
            const form = document.getElementById("exam-form");
            const answer = {
                q01: form.elements.q01.value,
                q02: form.elements.q02.value,
                q03: form.elements.q03.value,
                q04: [...form.elements.q04].filter(x => x.checked).map(x => x.value),
                q05: form.elements.q05.value,
                q06: Seq.order()
            };
            const confidence = {};
            CONF_QIDS.forEach(q => {
                const s = document.getElementById(`conf-${q}`);
                confidence[q] = s ? Number(s.value) : null;
            });
            return {
                studentId: form.elements.student_id.value,
                studentName: form.elements.student_name.value,
                answer,
                confidence,
                elapsedMs: Timer.elapsed(),
                lapMs: { ...this.lapAccum }
            };
        },

        // 未解答チェック（q05=感想は任意、q06=並べ替えは常に順序を持つ）。
        // 最初の未解答ステップへ誘導する。
        firstUnanswered(answer) {
            const empty = {
                q01: !answer.q01,
                q02: !answer.q02.trim(),
                q03: !answer.q03,
                q04: answer.q04.length === 0
            };
            return NAV_QIDS.findIndex(q => empty[q]);
        },

        async submit(event) {
            event.preventDefault();
            this.markLap();
            const data = this.collect();

            if (!data.studentId.trim() || !data.studentName.trim()) {
                alert("学籍番号と氏名を入力してください。");
                this.show(0);
                return;
            }

            const bad = this.firstUnanswered(data.answer);
            if (bad !== -1) {
                alert(`未解答の問題があります（問${bad + 1}）。`);
                this.show(bad);
                return;
            }

            setMe(data.studentId);
            setName(data.studentName);
            const btn = document.getElementById("btn-submit");
            btn.disabled = true;
            btn.textContent = "採点中…";

            try {
                const record = await apiPost("../api/saiten", data);
                Timer.stop();
                this.stopGhost();
                await this.renderResult(record, data);
            } catch (err) {
                console.error(err);
                alert("送信に失敗しました。通信を確認して、もう一度送信してください。");
                btn.disabled = false;
                btn.textContent = "回答を送信";
            }
        },

        // 解答表示用の整形（採点結果の各行）
        // 内部値ではなく画面で見た表記で表示する（q04=選択肢ラベル／q06=項目テキスト）
        answerText(qid, answer) {
            const v = answer[qid];
            if (Array.isArray(v)) {
                if (qid === "q06") {
                    return v.map(id => {
                        const t = Seq.textOf(id);
                        return t.length > 12 ? t.slice(0, 12) + "…" : t;
                    }).join(" → ");
                }
                if (qid === "q04") {
                    const labels = v.map(val => {
                        const input = document.querySelector(`input[name="q04"][value="${val}"]`);
                        const label = input && document.querySelector(`label[for="${input.id}"]`);
                        return label ? label.textContent : val;
                    });
                    return labels.join("、") || "（未選択）";
                }
                return v.join("、") || "（未選択）";
            }
            return String(v).trim() || "（未記入）";
        },

        async renderResult(record, sent) {
            document.getElementById("exam-form").classList.add("hide");
            document.getElementById("exam-header").classList.add("hide");

            const saiten = record.server.saiten;
            const correct = record.server.correct;

            // 平均所要時間（全レコードから算出・ベストエフォート）
            let avgText = "";
            try {
                const recs = await apiPost("../api/getdata", {});
                const times = recs
                    .map(r => r.client && r.client.elapsedMs)
                    .filter(t => typeof t === "number");
                if (times.length) {
                    const avg = times.reduce((a, b) => a + b, 0) / times.length;
                    avgText = `（平均 ${fmtTime(avg)}）`;
                }
            } catch (_) { /* 平均は付加情報なので失敗しても無視 */ }

            const panel = document.getElementById("result-panel");
            panel.innerHTML = "";

            const stamp = el("div", "score-stamp");
            stamp.appendChild(el("span", "score-num num", `${correct} / ${TOTAL}`));
            stamp.appendChild(el("span", "score-label", "SCORE"));
            panel.appendChild(stamp);

            // F-R3: 所要時間・全体平均・正答率を併記
            const rate = Math.round((correct / TOTAL) * 100);
            panel.appendChild(el("p", "result-meta num",
                `所要時間 ${fmtTime(sent.elapsedMs)} ${avgText}　正答率 ${rate}%`));

            // F-K3: 自己ベスト比（ゴーストがいた場合のみ）
            if (this.ghost) {
                const diff = sent.elapsedMs - this.ghost.total;
                const text = diff < 0
                    ? `自己ベスト更新！（${fmtTime(this.ghost.total)} → ${fmtTime(sent.elapsedMs)}）`
                    : `自己ベスト ${fmtTime(this.ghost.total)} との差 +${fmtTime(diff)}`;
                panel.appendChild(el("p", "result-meta num", text));
            }

            const list = el("div", "result-list");
            SCORED_QIDS.forEach((q) => {
                const ok = saiten[q];
                const row = el("div", `result-row ${ok ? "correct" : "wrong"}`);
                row.appendChild(el("span", "mark", ok ? "✓" : "✗"));
                const detail = el("div", "detail");
                const line = el("div");
                line.appendChild(el("span", "qno", `(${qNum(q)})`));
                line.appendChild(document.createTextNode(`あなたの解答: ${this.answerText(q, sent.answer)}`));
                detail.appendChild(line);
                if (!ok) detail.appendChild(el("span", "hint", `ヒント: ${HINTS[q]}`));
                row.appendChild(detail);
                list.appendChild(row);
            });
            panel.appendChild(list);

            // F-E6: 問別所要時間（ラップタイム）の可視化＝つまずきの場所を示す
            const lapBox = el("div", "lap-box");
            lapBox.appendChild(el("h2", null, "問別の所要時間"));
            const laps = NAV_QIDS.map(q => ({ q, ms: sent.lapMs[q] || 0 }));
            const maxLap = Math.max(...laps.map(l => l.ms), 1);
            laps.forEach(({ q, ms }) => {
                const row = el("div", "weak-row");
                row.appendChild(el("span", "weak-name", `問${qNum(q)}`));
                const track = el("div", "weak-bar-track");
                const bar = el("div", "lap-bar");
                bar.style.width = `${Math.round((ms / maxLap) * 100)}%`;
                track.appendChild(bar);
                row.appendChild(track);
                row.appendChild(el("span", "weak-pct num", fmtTime(ms)));
                lapBox.appendChild(row);
            });
            panel.appendChild(lapBox);

            const actions = el("div", "result-actions");
            const again = el("a", "btn", "もう一度");
            again.href = "exam.html";
            const hist = el("a", "btn secondary", "履歴を見る");
            hist.href = "showDbData.html";
            const top = el("a", "btn secondary", "トップへ");
            top.href = "index.html";
            actions.append(again, hist, top);
            panel.appendChild(actions);

            panel.classList.remove("hide");
        }
    };

    /* ------------------------------------------------------------------
       showDbData.html — 履歴・検索・弱点分析
       ------------------------------------------------------------------ */
    const History = {
        records: [],

        async init() {
            const meInput = document.getElementById("me-input");
            const search = document.getElementById("search");
            const onlyMe = document.getElementById("only-me");
            if (meInput) meInput.value = getMe();

            try {
                const recs = await apiPost("../api/getdata", {});
                // server.date 降順
                this.records = recs.sort((a, b) =>
                    String(b.server?.date || "").localeCompare(String(a.server?.date || "")));
            } catch (err) {
                console.error(err);
                document.getElementById("history-body").innerHTML = "";
                const empty = document.getElementById("history-empty");
                empty.textContent = "履歴の取得に失敗しました。";
                empty.classList.remove("hide");
                return;
            }

            const rerender = () => this.render();
            if (search) search.addEventListener("input", rerender);
            if (onlyMe) onlyMe.addEventListener("change", rerender);
            if (meInput) meInput.addEventListener("input", rerender);
            this.render();
        },

        render() {
            const q = (document.getElementById("search")?.value || "").trim();
            const onlyMe = document.getElementById("only-me")?.checked;
            const me = (document.getElementById("me-input")?.value || "").trim();

            let rows = this.records;
            if (onlyMe && me) rows = rows.filter(r => r.client?.studentId === me);
            if (q) rows = rows.filter(r =>
                (r.client?.studentId || "").includes(q) ||
                (r.client?.studentName || "").includes(q));

            const tbody = document.getElementById("history-body");
            const empty = document.getElementById("history-empty");
            tbody.innerHTML = "";

            if (!rows.length) {
                empty.textContent = "該当する解答履歴がありません。";
                empty.classList.remove("hide");
            } else {
                empty.classList.add("hide");
                rows.forEach(r => {
                    const tr = document.createElement("tr");
                    if (me && r.client?.studentId === me) tr.className = "rank-me";
                    tr.appendChild(el("td", "num", r.server?.date || "—"));
                    tr.appendChild(el("td", null, r.client?.studentId || "—"));
                    tr.appendChild(el("td", null, r.client?.studentName || "—"));
                    tr.appendChild(el("td", "num", `${r.server?.correct ?? "—"} / ${TOTAL}`));
                    tr.appendChild(el("td", "num", fmtTime(r.client?.elapsedMs)));
                    tbody.appendChild(tr);
                });
            }

            this.renderWeakness(me);
        },

        // 自分のレコードから問題ごとの誤答率を算出し降順表示
        renderWeakness(me) {
            const box = document.getElementById("weakness");
            box.innerHTML = "";
            const mine = me ? this.records.filter(r => r.client?.studentId === me) : [];

            if (!mine.length) {
                box.appendChild(el("h2", null, "弱点分析"));
                box.appendChild(el("p", "empty",
                    "学籍番号を入力すると、あなたの誤答率が問題ごとに表示されます。"));
                return;
            }

            box.appendChild(el("h2", null, `弱点分析（${me} さんの ${mine.length} 回分）`));

            const addBar = (label, pct) => {
                const row = el("div", "weak-row");
                row.appendChild(el("span", "weak-name", label));
                const track = el("div", "weak-bar-track");
                const bar = el("div", "weak-bar");
                bar.style.width = `${pct}%`;
                track.appendChild(bar);
                row.appendChild(track);
                row.appendChild(el("span", "weak-pct num", `${pct}%`));
                box.appendChild(row);
            };

            // 問題別の誤答率（降順）
            box.appendChild(el("p", "weak-caption", "問題別の誤答率"));
            SCORED_QIDS.map((q) => {
                const wrong = mine.filter(r => r.server?.saiten?.[q] === false).length;
                return { label: `問${qNum(q)}`, pct: Math.round((wrong / mine.length) * 100) };
            }).sort((a, b) => b.pct - a.pct)
              .forEach(s => addBar(s.label, s.pct));

            // F-H4: 分野別の誤答率（CATEGORY辞書で問→分野に集約）
            box.appendChild(el("p", "weak-caption", "分野別の誤答率"));
            const cats = new Map();   // 分野 -> {total, wrong}
            mine.forEach(r => {
                SCORED_QIDS.forEach(q => {
                    const res = r.server?.saiten?.[q];
                    if (typeof res !== "boolean") return;
                    const c = CATEGORY[q];
                    const s = cats.get(c) || { total: 0, wrong: 0 };
                    s.total++;
                    if (!res) s.wrong++;
                    cats.set(c, s);
                });
            });
            [...cats.entries()]
                .map(([label, s]) => ({ label, pct: Math.round((s.wrong / s.total) * 100) }))
                .sort((a, b) => b.pct - a.pct)
                .forEach(s => addBar(s.label, s.pct));
        }
    };

    /* ------------------------------------------------------------------
       F-K2: レーティング（ELO風の相対評価）
       全レコードを時系列順に処理し、受験1回を「その時点の全体との対戦」とみなす。
         得点率 s = correct / TOTAL
         期待値 E = 1 / (1 + 10^((R_avg - R) / 400))   R_avg = 全員の現在レート平均
         更新    R += K * (s - E)                        初期値1500, K=32
       高レートほど高得点が「当たり前」になり(E↑)、上げ幅が絞られる＝相対評価。
       ------------------------------------------------------------------ */
    function computeRatings(records) {
        const INIT = 1500, K = 32;
        const R = new Map();   // studentId -> rating
        [...records]
            .filter(r => r.client?.studentId)
            .sort((a, b) => String(a.server?.date || "").localeCompare(String(b.server?.date || "")))
            .forEach(r => {
                const id = r.client.studentId;
                const cur = R.get(id) ?? INIT;
                const all = [...R.values()];
                const avg = all.length ? all.reduce((x, y) => x + y, 0) / all.length : INIT;
                const s = (r.server?.correct ?? 0) / TOTAL;
                const e = 1 / (1 + Math.pow(10, (avg - cur) / 400));
                R.set(id, cur + K * (s - e));
            });
        return R;
    }

    /* ------------------------------------------------------------------
       rank.html — ランキング集計
       ------------------------------------------------------------------ */
    const Ranking = {
        async init() {
            let recs;
            try {
                recs = await apiPost("../api/getdata", {});
            } catch (err) {
                console.error(err);
                const empty = document.getElementById("rank-empty");
                empty.textContent = "ランキングの取得に失敗しました。";
                empty.classList.remove("hide");
                return;
            }
            this.render(recs);
        },

        render(recs) {
            const tbody = document.getElementById("rank-body");
            const empty = document.getElementById("rank-empty");
            tbody.innerHTML = "";

            // 学籍番号でグループ化し、最高correct（同点は最小elapsedMs）を代表値に
            const byId = new Map();
            recs.forEach(r => {
                const id = r.client?.studentId;
                if (!id) return;
                const correct = r.server?.correct ?? 0;
                const time = typeof r.client?.elapsedMs === "number" ? r.client.elapsedMs : Infinity;
                const cur = byId.get(id);
                const cand = { id, name: r.client?.studentName || id, correct, time };
                if (!cur ||
                    cand.correct > cur.correct ||
                    (cand.correct === cur.correct && cand.time < cur.time)) {
                    byId.set(id, cand);
                }
            });

            // F-K2: レートを付与し、レート順で順位付け（同点はベストスコア→タイム）
            const ratings = computeRatings(recs);
            const list = [...byId.values()].map(p => ({
                ...p,
                rating: Math.round(ratings.get(p.id) ?? 1500)
            })).sort((a, b) =>
                b.rating - a.rating || b.correct - a.correct || a.time - b.time);

            if (!list.length) {
                empty.textContent = "まだ解答がありません。最初の小テストを受けてみよう。";
                empty.classList.remove("hide");
                return;
            }
            empty.classList.add("hide");

            const me = getMe();
            list.forEach((p, i) => {
                const tr = document.createElement("tr");
                if (p.id === me) tr.className = "rank-me";
                tr.appendChild(el("td", "rank-pos num", `${i + 1}`));
                tr.appendChild(el("td", null, p.name));
                tr.appendChild(el("td", "num", `${p.rating}`));
                tr.appendChild(el("td", "num", `${p.correct} / ${TOTAL}`));
                tr.appendChild(el("td", "num", p.time === Infinity ? "—" : fmtTime(p.time)));
                tbody.appendChild(tr);
            });
        }
    };

    /* ------------------------------------------------------------------
       index.html — 受験者情報モーダル
       ------------------------------------------------------------------ */
    const Index = {
        init() {
            const btnExam = document.getElementById("btn-exam");
            const modal = document.getElementById("student-modal");
            const idInput = document.getElementById("modal-student-id");
            const nameInput = document.getElementById("modal-student-name");
            const btnStart = document.getElementById("modal-start");
            if (!btnExam || !modal) return;

            // 前回入力値をプリフィル
            idInput.value = getMe();
            nameInput.value = getName();

            btnExam.addEventListener("click", (e) => {
                e.preventDefault();
                modal.classList.remove("hide");
                (idInput.value ? nameInput : idInput).focus();
            });

            const tryStart = () => {
                const id = idInput.value.trim();
                const name = nameInput.value.trim();
                if (!id || !name) {
                    alert("学籍番号と氏名を入力してください。");
                    (!id ? idInput : nameInput).focus();
                    return;
                }
                setMe(id);
                setName(name);
                window.location.href = "exam.html";
            };

            btnStart.addEventListener("click", tryStart);
            [idInput, nameInput].forEach(input => {
                input.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") tryStart();
                });
            });
        }
    };

    /* ------------------------------------------------------------------
       ページ自動初期化
       ------------------------------------------------------------------ */
    function init() {
        const page = document.body.getAttribute("data-page");
        switch (page) {
            case "index": Index.init(); break;
            case "exam": Exam.init(); break;
            case "history": History.init(); break;
            case "rank": Ranking.init(); break;
        }
    }

    document.addEventListener("DOMContentLoaded", init);

    // デベロッパーツール Easter egg
    window.kyukei = () => window.open('game.html', '_blank');
    console.log(
        '%c// 息抜きしたい？ → %ckyukei()%c を実行してみて',
        'color:#5c6370; font-family:monospace',
        'color:#98c379; font-family:monospace',
        'color:#5c6370; font-family:monospace'
    );

    // 疎通確認などから使えるよう公開
    return { apiGet, apiPost, fmtTime, Exam, History, Ranking };
})();
