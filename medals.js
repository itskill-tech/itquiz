"use strict";

/*
 * IT基礎クイズ：新規メダル獲得判定
 *
 * storage.js → effects.js → medals.js → app.js
 * の順に読み込んでください。
 *
 * 成績保存前後の自己ベストを比較するため、
 * すでに取得条件を満たしているメダルは再演出しません。
 */

(() => {
  const originalStorage = window.ITQUIZ_STORAGE;

  if (!originalStorage) {
    console.warn("ITQuiz: medal detection requires storage.js");
    return;
  }

  const tiers = ["bronze", "silver", "gold", "platinum"];

  function collectNewAwards({
    awards,
    before,
    after,
    thresholds,
    title,
    condition
  }) {
    thresholds.forEach((threshold, index) => {
      if (before < threshold && after >= threshold) {
        awards.push({
          tier: tiers[index],
          title,
          condition: condition(threshold)
        });
      }
    });
  }

  function localDateKey() {
    const date = new Date();

    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  function dayNumber(key) {
    if (
      typeof key !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(key)
    ) {
      return null;
    }

    const [year, month, day] = key.split("-").map(Number);
    const time = Date.UTC(year, month - 1, day);

    if (new Date(time).toISOString().slice(0, 10) !== key) {
      return null;
    }

    return Math.floor(time / 86400000);
  }

  function bestStudyStreak(dates) {
    const today = dayNumber(localDateKey());

    const days = [...new Set(
      dates.map(dayNumber).filter(
        (day) => day !== null && day <= today
      )
    )].sort((a, b) => a - b);

    let best = 0;
    let current = 0;
    let previous = null;

    for (const day of days) {
      current = previous !== null && day === previous + 1
        ? current + 1
        : 1;

      best = Math.max(best, current);
      previous = day;
    }

    return best;
  }

  function detectNewAwards(before, after) {
    const awards = [];

    collectNewAwards({
      awards,
      before: before.random.bestPerfectStreak,
      after: after.random.bestPerfectStreak,
      thresholds: [2, 4, 7, 10],
      title: "全ジャンル10問チャレンジ",
      condition: (value) =>
        `全ジャンル10問で${value}回連続満点`
    });

    const genres = Object.keys(after.genres);

    for (const genre of genres) {
      const previousBest = Object.hasOwn(before.genres, genre)
        ? before.genres[genre].bestPerfectStreak
        : 0;

      collectNewAwards({
        awards,
        before: previousBest,
        after: after.genres[genre].bestPerfectStreak,
        thresholds: [2, 4, 7, 10],
        title: `ジャンル別：${genre}`,
        condition: (value) =>
          `「${genre}」の10問で${value}回連続満点`
      });
    }

    collectNewAwards({
      awards,
      before: before.challenge.bestCorrectStreak,
      after: after.challenge.bestCorrectStreak,
      thresholds: [10, 25, 50, 100],
      title: "100問連続チャレンジ",
      condition: (value) =>
        `1回の挑戦で${value}問連続正解`
    });

    collectNewAwards({
      awards,
      before: bestStudyStreak(before.studyDates),
      after: bestStudyStreak(after.studyDates),
      thresholds: [3, 7, 30, 100],
      title: "連続学習",
      condition: (value) => `${value}日連続で学習`
    });

    return awards;
  }

  /*
   * 回答途中で獲得した連続学習メダルを一時保留します。
   * 回答中には演出せず、終了時やホーム復帰時に渡します。
   */
  const pendingStudyAwards = [];

  function takePendingStudyAwards() {
    return pendingStudyAwards.splice(0);
  }

  function recordChallengeStudyDay(session) {
    const before = originalStorage.getState();

    const result = originalStorage.recordChallengeStudyDay(session);

    if (!result.ok || !result.studyDayAdded) {
      return result;
    }

    try {
      const awards = detectNewAwards(before, result.state);

      for (const award of awards) {
        const alreadyPending = pendingStudyAwards.some(
          (item) =>
            item.tier === award.tier &&
            item.title === award.title &&
            item.condition === award.condition
        );

        if (!alreadyPending) {
          pendingStudyAwards.push(award);
        }
      }
    } catch (error) {
      // 演出判定の問題で、学習日の保存を失敗扱いにしません。
      console.warn(
        "ITQuiz: study medal detection failed",
        error
      );
    }

    return result;
  }

  
  function recordCompletedSession(session) {
    const before = originalStorage.getState();

    // 保存自体は既存の処理に任せます。
    const result = originalStorage.recordCompletedSession(session);

    if (!result.ok || result.duplicate) {
      return result;
    }

    try {
      const completedAwards = detectNewAwards(before, result.state);

      const awards = [
        ...takePendingStudyAwards(),
        ...completedAwards
      ];

      const perfectTen =
        session.mode !== "challenge" &&
        result.answeredCount === 10 &&
        result.correctCount === 10;

      const challengeCleared =
        session.mode === "challenge" &&
        result.answeredCount === 100 &&
        result.correctCount === 100;

      if (awards.length > 0 || perfectTen || challengeCleared) {
        /*
         * app.jsが結果画面を作り終えた後に演出を開始します。
         * メダルが複数あっても、1つの演出にまとめます。
         */
        window.setTimeout(() => {
          const effects = window.ITQUIZ_EFFECTS;

          if (!effects) {
            console.warn("ITQuiz: effects.js is not loaded");
            return;
          }

          if (awards.length > 0 || challengeCleared) {
            // 100問クリア・新規メダル・自己ベストを一つにまとめます。
            effects.playMedals(awards, {
              perfectTen,
              challengeCleared,
              newChallengeRecord:
                result.newChallengeRecord === true,
              challengeCorrectCount: result.correctCount
            }).catch((error) => {
              console.warn("ITQuiz: celebration failed", error);
            });
          } else if (perfectTen) {
            effects.playPerfect();
          }
        }, 150);
      }
    } catch (error) {
      // 演出の問題で、保存成功を失敗扱いにはしません。
      console.warn("ITQuiz: medal detection failed", error);
    }

    return result;
  }

  // app.jsからは、演出判定を追加した保存窓口を参照させます。
  window.ITQUIZ_STORAGE = Object.freeze({
    getState: () => originalStorage.getState(),
    getLoadError: () => originalStorage.getLoadError(),
    recordCompletedSession,
    recordChallengeStudyDay,
    takePendingStudyAwards
  });
})();
