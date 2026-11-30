"use strict";

/*
 * 本番問題データの読み込み。
 * ダミーデータへのフォールバックは行いません。
 * 問題本文・選択肢・pointの値は変換しません。
 */
window.ITQUIZ_DATA_READY = (async () => {
  const controller = new AbortController();

  const timeoutId = window.setTimeout(() => {
    controller.abort();
  }, 20000);

  try {
    const response = await fetch("./questions.json", {
      signal: controller.signal,
      cache: "no-cache"
    });

    if (!response.ok) {
      throw new Error(
        `問題データを取得できませんでした（HTTP ${response.status}）。`
      );
    }

    const data = await response.json();

    if (
      !data ||
      data.schemaVersion !== 1 ||
      !Array.isArray(data.questions) ||
      data.questions.length === 0
    ) {
      throw new Error("問題データの形式を読み取れませんでした。");
    }

    // 表示・出題に必要な構造だけを確認します。
    const ids = new Set();
    const letters = ["A", "B", "C", "D"];

    for (const question of data.questions) {
      if (
        !question ||
        typeof question.id !== "string" ||
        question.id.length === 0 ||
        ids.has(question.id) ||
        typeof question.genre !== "string" ||
        question.genre.length === 0 ||
        typeof question.point !== "string" ||
        question.point.length === 0 ||
        typeof question.prompt !== "string" ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        !question.options.every(
          (option) => typeof option === "string"
        ) ||
        !letters.includes(question.answer) ||
        typeof question.explanation !== "string"
      ) {
        throw new Error(
          "問題データに、読み込みに必要な形式の不一致があります。"
        );
      }

      ids.add(question.id);
    }

    return {
      ok: true,
      data
    };
  } catch (error) {
    console.warn("ITQuiz: question loading failed", error);

    return {
      ok: false,
      message: error.name === "AbortError"
        ? "問題データの読み込みが時間内に完了しませんでした。" +
          "通信状態を確認して再読み込みしてください。"
        : "問題データを読み込めませんでした。" +
          "通信状態または配信ファイルを確認し、" +
          "再読み込みしてください。"
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
})();
