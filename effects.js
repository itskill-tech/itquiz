"use strict";

/*
 * IT基礎クイズ：メダル獲得演出
 *
 * このファイルを読み込むだけでは演出は始まりません。
 * アプリ側から ITQUIZ_EFFECTS.playMedals() を呼び出します。
 * 成績の読み書きは行いません。
 */

(() => {
  const palettes = {
    bronze: {
      name: "ブロンズ",
      rank: 0,
      fill: "linear-gradient(135deg,#ffe1bf,#bd743c,#efbb88,#955124)",
      accent: "#efb67d",
      dark: "#713d20"
    },
    silver: {
      name: "シルバー",
      rank: 1,
      fill: "linear-gradient(135deg,#ffffff,#aabbd0,#edf7ff,#8295ad)",
      accent: "#e2f0ff",
      dark: "#465874"
    },
    gold: {
      name: "ゴールド",
      rank: 2,
      fill: "linear-gradient(135deg,#fff9cf,#eeb729,#fff0a0,#c78212)",
      accent: "#ffe79b",
      dark: "#79500c"
    },
    platinum: {
      name: "プラチナ",
      rank: 3,
      fill: "linear-gradient(110deg,#ffacd5,#ffe99d,#b5f5d2,#a8ddff,#c9b3ff,#ffacd5)",
      accent: "#f5e8ff",
      dark: "#583b87"
    }
  };

  let busy = false;

  function installStyles() {
    if (document.getElementById("quiz-effects-style")) return;

    const style = document.createElement("style");
    style.id = "quiz-effects-style";

    style.textContent = `
      .qe-dialog {
        --qe-accent: #ffe79b;
        --qe-dark: #79500c;
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        max-width: none;
        max-height: none;
        margin: 0;
        padding: 0;
        border: 0;
        overflow: hidden;
        color: white;
        background:
          radial-gradient(ellipse at 50% 40%,#70329b,#29104f 48%,#100c27);
        font-family: system-ui,sans-serif;
      }

      .qe-dialog::backdrop {
        background: #100c27;
      }

      .qe-dialog [hidden] {
        display: none !important;
      }

      .qe-stage {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        overflow: hidden;
      }

      .qe-glow {
        position: absolute;
        left: 50%;
        top: 44%;
        width: min(80vw,450px);
        aspect-ratio: 1;
        border-radius: 50%;
        background: radial-gradient(
          circle,#fff4bf,var(--qe-accent) 8%,transparent 65%
        );
        animation: qe-gather 3s ease-out both;
        pointer-events: none;
      }

      .qe-caption {
        position: relative;
        margin: 140px 20px 0;
        color: #f6edff;
        font-size: clamp(1rem,4.5vw,1.4rem);
        font-weight: 900;
        letter-spacing: 2px;
        text-align: center;
      }

      .qe-band {
        width: 125%;
        padding: 25px 12px;
        border-block: 4px solid var(--qe-accent);
        background: var(--qe-fill);
        box-shadow: 0 0 45px var(--qe-accent);
        text-align: center;
        transform: rotate(-8deg);
        animation: qe-cutin 2s ease both;
      }

      .qe-band strong {
        display: block;
        color: var(--qe-dark);
        font-size: clamp(1.6rem,7vw,3rem);
        font-weight: 1000;
        text-shadow: 0 2px 0 #ffffff88;
      }

      .qe-band small {
        color: var(--qe-dark);
        font-size: .75rem;
        font-weight: 900;
        letter-spacing: 3px;
      }

      .qe-rainbow .qe-band {
        background-size: 220% 100%;
        animation: qe-cutin 2s ease both,qe-rainbow 4s linear infinite;
      }

      .qe-skip {
        position: absolute;
        z-index: 5;
        top: max(16px,env(safe-area-inset-top));
        right: 16px;
        width: auto;
        min-height: 44px;
        padding: 9px 15px;
        border: 1px solid #ffffff88;
        border-radius: 30px;
        background: #21133de6;
        color: white;
        box-shadow: none;
        font: inherit;
        cursor: pointer;
      }

      .qe-reveal {
        position: absolute;
        inset: 0;
        z-index: 2;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 40px 20px;
        text-align: center;
        overscroll-behavior: contain;
      }

      .qe-content {
        position: relative;
        max-width: 460px;
        margin: auto;
        padding: 28px 16px;
        border: 2px solid var(--qe-accent);
        border-radius: 28px;
        background: #20103988;
        box-shadow: 0 0 35px #ffd66e33;
      }

      .qe-congrats {
        margin: 0;
        color: var(--qe-accent);
        font-size: clamp(1.05rem,5vw,1.65rem);
        font-weight: 1000;
        letter-spacing: .5px;
        text-shadow: 0 3px 0 #5b345d,0 0 20px #ffffff44;
      }

      .qe-medal {
        display: grid;
        place-items: center;
        width: min(54vw,210px);
        aspect-ratio: 1;
        margin: 42px auto 30px;
        border: 10px solid var(--qe-accent);
        border-radius: 50%;
        background: var(--qe-fill);
        box-shadow:
          0 0 0 7px var(--qe-dark),
          0 0 65px var(--qe-accent),
          inset 0 0 0 4px #ffffff77;
        color: var(--qe-dark);
        font-size: 6rem;
        line-height: 1;
        animation: qe-medal-in .65s cubic-bezier(.2,1.4,.5,1) both;
      }

      .qe-rainbow .qe-medal {
        background-size: 220% 100%;
        animation:
          qe-medal-in .65s cubic-bezier(.2,1.4,.5,1) both,
          qe-rainbow 5s linear infinite;
      }

      .qe-title {
        margin: 20px 0;
        color: var(--qe-accent);
        font-size: 1.5rem;
        font-weight: 1000;
      }

      .qe-award {
        margin: 12px 0;
        padding: 14px;
        border: 1px solid #ffffff44;
        border-radius: 14px;
        background: #ffffff0f;
        color: white;
      }

      .qe-award strong {
        display: block;
        font-size: 1.05rem;
      }

      .qe-award p {
        margin: 6px 0 0;
        font-size: .9rem;
        line-height: 1.7;
        white-space: pre-wrap;
      }

      .qe-close {
        width: 100%;
        min-height: 56px;
        margin-top: 22px;
        padding: 13px;
        border: 2px solid var(--qe-accent);
        border-radius: 16px;
        background: var(--qe-fill);
        color: var(--qe-dark);
        font: inherit;
        font-weight: 900;
        box-shadow: 0 5px 0 var(--qe-dark);
        cursor: pointer;
      }

      .qe-skip:focus-visible,
      .qe-close:focus-visible {
        outline: 3px solid white;
        outline-offset: 5px;
      }

      .qe-confetti {
        position: absolute;
        z-index: 3;
        top: -25px;
        width: 10px;
        height: 17px;
        pointer-events: none;
        animation: qe-fall linear both;
      }

      @keyframes qe-gather {
        from {
          opacity: 0;
          transform: translate(-50%,-50%) scale(.05);
        }
        to {
          opacity: 1;
          transform: translate(-50%,-50%) scale(1.2);
        }
      }

      @keyframes qe-cutin {
        0% { transform: translateX(-110%) rotate(-8deg); opacity: 0; }
        18%,85% { transform: translateX(0) rotate(-8deg); opacity: 1; }
        100% { transform: translateX(110%) rotate(-8deg); opacity: 0; }
      }

      @keyframes qe-medal-in {
        from { transform: scale(.35); opacity: 0; }
        to { transform: scale(1); opacity: 1; }
      }

      @keyframes qe-rainbow {
        to { background-position: 220% 0; }
      }

      @keyframes qe-fall {
        to { transform: translateY(110vh) rotate(650deg); }
      }

      @media (prefers-reduced-motion:reduce) {
        .qe-dialog *,
        .qe-dialog *::before,
        .qe-dialog *::after {
          animation: none !important;
          transition: none !important;
        }

        .qe-confetti {
          display: none;
        }
      }
    `;

    document.head.append(style);
  }

  function add(parent, tag, text, className) {
    const element = document.createElement(tag);
    if (text !== null) element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  async function playMedals(awards, options = {}) {
    const challengeCleared = options.challengeCleared === true;

    if (
      busy ||
      !Array.isArray(awards) ||
      (awards.length === 0 && !challengeCleared)
    ) {
      return false;
    }

    const valid = awards.filter(
      (award) =>
        award &&
        Object.hasOwn(palettes, award.tier) &&
        typeof award.title === "string" &&
        typeof award.condition === "string"
    );

    if (valid.length === 0 && !challengeCleared) return false;

    busy = true;
    installStyles();

    // 100問クリアは、取得済みメダルの有無にかかわらず虹色演出。
    const highest = challengeCleared
      ? { tier: "platinum" }
      : valid.reduce(
          (best, award) =>
            palettes[award.tier].rank > palettes[best.tier].rank
              ? award
              : best
        );

    const palette = palettes[highest.tier];
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const dialog = document.createElement("dialog");
    dialog.className =
      "qe-dialog" +
      (highest.tier === "platinum" ? " qe-rainbow" : "");

    dialog.style.setProperty("--qe-fill", palette.fill);
    dialog.style.setProperty("--qe-accent", palette.accent);
    dialog.style.setProperty("--qe-dark", palette.dark);
    dialog.setAttribute("aria-label", "新規メダル獲得演出");

    const stage = add(dialog, "div", null, "qe-stage");
    stage.setAttribute("aria-hidden", "true");

    add(stage, "div", null, "qe-glow");
    add(
      stage,
      "p",
      "何かが、輝きはじめた…",
      "qe-caption"
    );

    const skip = add(
      dialog, "button", "演出をスキップ ≫", "qe-skip"
    );
    skip.type = "button";

    const reveal = add(dialog, "div", null, "qe-reveal");
    reveal.hidden = true;

    const content = add(reveal, "div", null, "qe-content");

    const congrats = add(
      content, "h2", "CONGRATULATIONS!", "qe-congrats"
    );
    congrats.id = "qe-congrats";

    // 満点とメダルを同時達成した場合は、この画面にまとめます。
    if (options.perfectTen === true) {
      const perfect = add(
        content,
        "p",
        "10 / 10 PERFECT!"
      );

      perfect.style.cssText =
        "margin:20px 0 0;color:#fff0a5;" +
        "font-size:1.6rem;font-weight:1000;";
    }
    
    const medal = add(
      content,
      "div",
      challengeCleared ? "🏆" : "★",
      "qe-medal"
    );

    medal.setAttribute("aria-hidden", "true");

    if (challengeCleared) {
      medal.style.cssText =
        "width:min(62vw,250px);" +
        "font-size:8rem;" +
        "box-shadow:0 0 0 9px #fff1ab," +
        "0 0 95px #e8bcff,inset 0 0 0 5px #ffffff88;";

      const complete = add(
        content,
        "p",
        "100 / 100 COMPLETE!"
      );

      complete.style.cssText =
        "margin:24px 0;color:#fff1a3;" +
        "font-size:clamp(1.3rem,6vw,2rem);" +
        "font-weight:1000;text-shadow:0 0 20px #ffd36588;";

      add(
        content,
        "p",
        "100問連続正解！ 完全制覇！"
      );
    }

    if (valid.length > 0) {
      add(
        content,
        "p",
        valid.length === 1
          ? `${palettes[valid[0].tier].name}メダル獲得！`
          : `${valid.length}個のメダルを獲得！`,
        "qe-title"
      );
    }

    for (const award of valid) {
      const item = add(content, "div", null, "qe-award");

      add(
        item,
        "strong",
        `${palettes[award.tier].name}｜${award.title}`
      );

      add(item, "p", award.condition);
    }

    // メダルと同時に自己ベストを更新した場合、
    // 別の演出を重ねず、この祝福画面にまとめます。
    if (
      options.newChallengeRecord === true &&
      Number.isInteger(options.challengeCorrectCount) &&
      options.challengeCorrectCount > 0 &&
      options.challengeCorrectCount <= 100
    ) {
      const recordBox = add(
        content, "div", null, "qe-award"
      );

      recordBox.style.border = "2px solid #ffe79b";
      recordBox.style.background =
        "linear-gradient(120deg,#69451488,#b77e2422)";

      const recordTitle = add(
        recordBox, "strong", "NEW RECORD!"
      );

      recordTitle.style.color = "#fff0a5";
      recordTitle.style.fontSize = "1.4rem";

      add(
        recordBox,
        "p",
        `自己ベスト更新　${options.challengeCorrectCount}問連続正解`
      );
    }
    
    const close = add(
      content, "button", "やった！ 結果を見る", "qe-close"
    );
    close.type = "button";

    document.body.append(dialog);

    return new Promise((resolve) => {
      let timers = [];
      let revealed = false;
      let closed = false;

      function clearTimers() {
        timers.forEach(window.clearTimeout);
        timers = [];
      }

      function schedule(callback, delay) {
        timers.push(window.setTimeout(callback, delay));
      }

      function finish() {
        if (closed) return;
        closed = true;
        clearTimers();

        if (dialog.open) dialog.close();
        dialog.remove();

        document.body.style.overflow = previousOverflow;
        busy = false;

        if (
          previousFocus &&
          previousFocus.isConnected &&
          !previousFocus.closest("[hidden]")
        ) {
          previousFocus.focus();
        }

        resolve(true);
      }

      function showConfetti() {
        if (reduceMotion) return;

        const colors = highest.tier === "platinum"
          ? ["#ff9bcf","#ffe591","#9ef3cb","#9edbff","#c5a4ff"]
          : [palette.accent,"#fff3bd","#ffffff","#be9bff"];

        const count = challengeCleared
          ? 160
          : highest.tier === "platinum"
            ? 120
            : 90;

        for (let i = 0; i < count; i++) {
          const piece = add(
            dialog, "i", null, "qe-confetti"
          );

          piece.setAttribute("aria-hidden", "true");
          piece.style.left = Math.random() * 100 + "%";
          piece.style.background = colors[i % colors.length];
          piece.style.animationDuration =
            2.8 + Math.random() * 2 + "s";
          piece.style.animationDelay = Math.random() * .8 + "s";

          piece.addEventListener(
            "animationend",
            () => piece.remove(),
            { once: true }
          );
        }
      }

      function showReveal() {
        if (closed || revealed) return;
        revealed = true;
        clearTimers();

        stage.hidden = true;
        skip.hidden = true;
        reveal.hidden = false;

        dialog.removeAttribute("aria-label");
        dialog.setAttribute("aria-labelledby", "qe-congrats");

        showConfetti();
        close.focus();
      }

      skip.addEventListener("click", showReveal);
      close.addEventListener("click", finish);

      dialog.addEventListener("cancel", (event) => {
        event.preventDefault();

        // Escapeキーは、演出中なら公開へ、公開後なら終了。
        if (revealed) finish();
        else showReveal();
      });

      dialog.addEventListener("keydown", (event) => {
        if (event.key === "Tab") {
          event.preventDefault();
          (revealed ? close : skip).focus();
        }
      });

      try {
        dialog.showModal();
        document.body.style.overflow = "hidden";
      } catch (error) {
        console.warn("ITQuiz: effect could not open", error);
        finish();
        return;
      }

      if (reduceMotion) {
        showReveal();
        return;
      }

      skip.focus();

      // 予兆を約3秒表示します。
      schedule(() => {
        stage.replaceChildren();

        const band = add(stage, "div", null, "qe-band");

        add(
          band,
          "small",
          challengeCleared
            ? "ULTIMATE CHALLENGE COMPLETE"
            : "ACHIEVEMENT UNLOCKED"
        );

        add(
          band,
          "strong",
          challengeCleared
            ? "100問連続、完全制覇！"
            : "新たな実績、解放！"
        );
      }, 3000);

      // カットイン約2秒の後、獲得内容を公開します。
      schedule(showReveal, 5000);
    });
  }

  // 10問満点：結果確認を妨げない短い紙吹雪。
  function playPerfect() {
    if (busy) return;

    const score = document.getElementById("score");
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // 動きを減らす場合も、達成内容は文字で伝えます。
    if (score) {
      score.textContent = "10 / 10 PERFECT!";
    }

    if (reduceMotion) return;

    const layer = document.createElement("div");

    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText =
      "position:fixed;inset:0;z-index:100;" +
      "overflow:hidden;pointer-events:none;";

    document.body.append(layer);

    const colors = [
      "#ffd35e",
      "#a779f5",
      "#54c9ff",
      "#ff86b8",
      "#6addae"
    ];

    const animations = [];

    for (let i = 0; i < 65; i++) {
      const piece = document.createElement("i");

      piece.style.cssText =
        "position:absolute;top:-25px;" +
        "width:9px;height:16px;border-radius:2px;";

      piece.style.left = Math.random() * 100 + "%";
      piece.style.background = colors[i % colors.length];

      layer.append(piece);

      animations.push(
        piece.animate(
          [
            {
              transform: "translate(0,-20px) rotate(0deg)",
              opacity: 1
            },
            {
              transform:
                `translate(${Math.random() * 120 - 60}px,` +
                `${window.innerHeight + 60}px) rotate(` +
                `${Math.random() * 600 - 300}deg)`,
              opacity: 0
            }
          ],
          {
            duration: 1400 + Math.random() * 500,
            delay: Math.random() * 200,
            easing: "cubic-bezier(.15,.4,.65,1)",
            fill: "both"
          }
        )
      );
    }

    window.setTimeout(() => {
      animations.forEach((animation) => animation.cancel());
      layer.remove();
    }, 2300);
  }

  window.ITQUIZ_EFFECTS = Object.freeze({
    playMedals,
    playPerfect
  });
})();
