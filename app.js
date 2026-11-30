"use strict";

(async () => {
  const letters = ["A", "B", "C", "D"];
  let data = window.ITQUIZ_DATA;
  const storage = window.ITQUIZ_STORAGE;
  const get = (id) => document.getElementById(id);

  const home = get("home");
  const quiz = get("quiz");
  const result = get("result");
  const achievements = get("achievements");
  const errorBox = get("error");
  const form = get("answer-form");
  const optionsBox = get("options");
  const confirmButton = get("confirm");
  const genreSelect = get("genre-select");

  let pool = [];
  let session = null;

  function uniqueQuestions(items) {
    const seen = new Set();

    return items.filter((question) => {
      if (seen.has(question.id)) return false;
      seen.add(question.id);
      return true;
    });
  }

  function shuffled(items) {
    const copy = [...items];

    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    return copy;
  }

  /*
   * ジャンル別10問：
   * 現在の連続満点記録で未出題のポイントから、
   * まず異なるポイントを1つずつ優先して選びます。
   *
   * pointは変換せず、問題データに入っている文字列を使います。
   * 足りない分は残りの問題から補い、最後に表示順を混ぜます。
   */
  function selectGenreQuestions(candidates, genre, count) {
    let seenPoints = new Set();

    if (storage) {
      if (storage.getLoadError()) {
        throw new Error(
          "保存済みの成績を読み込めないため、" +
          "学習ポイントの出題履歴を確認できません。" +
          "ジャンル別チャレンジの開始を停止しました。"
        );
      }

      const state = storage.getState();
      const record = Object.hasOwn(state.genres, genre)
        ? state.genres[genre]
        : null;

      // 連続満点が0の場合は、新しい記録として開始します。
      if (record && record.currentPerfectStreak > 0) {
        if (!Array.isArray(record.seenPointsInStreak)) {
          throw new Error(
            "学習ポイントの出題履歴を確認できません。" +
            "保存データを保護するため、開始を停止しました。"
          );
        }

        seenPoints = new Set(record.seenPointsInStreak);
      }
    }

    const unseenGroups = new Map();

    for (const question of candidates) {
      const point = question.point;

      if (
        typeof point !== "string" ||
        point.length === 0 ||
        seenPoints.has(point)
      ) {
        continue;
      }

      if (!unseenGroups.has(point)) {
        unseenGroups.set(point, []);
      }

      unseenGroups.get(point).push(question);
    }

    const selected = [];
    const selectedIds = new Set();

    // ポイント自体の順番もランダムにします。
    for (const group of shuffled([...unseenGroups.values()])) {
      if (selected.length >= count) break;

      const question = group[
        Math.floor(Math.random() * group.length)
      ];

      selected.push(question);
      selectedIds.add(question.id);
    }

    // 未出題ポイントだけで足りない分を補います。
    const remaining = shuffled(
      candidates.filter(
        (question) => !selectedIds.has(question.id)
      )
    );

    selected.push(
      ...remaining.slice(0, count - selected.length)
    );

    return shuffled(selected);
  }

  
  function makeSessionId() {
    if (
      window.crypto &&
      typeof window.crypto.randomUUID === "function"
    ) {
      return window.crypto.randomUUID();
    }

    return (
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2)
    );
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.hidden = true;
  }

  function focusHeading(id) {
    get(id).focus();
  }

  function showScreen(target) {
    for (const screen of [home, quiz, result, achievements]) {
      screen.hidden = screen !== target;
    }

    window.scrollTo(0, 0);
  }

  /*
   * 回答途中で獲得した連続学習メダルを、
   * ホームへ戻った後にまとめて表示します。
   */
  async function showPendingStudyAwards() {
    const effects = window.ITQUIZ_EFFECTS;

    // 表示機能がない場合は、保留分を取り出しません。
    if (
      !storage ||
      typeof storage.takePendingStudyAwards !== "function" ||
      !effects ||
      typeof effects.playMedals !== "function"
    ) {
      return;
    }

    try {
      const awards = storage.takePendingStudyAwards();

      if (awards.length === 0) return;

      await effects.playMedals(awards);
    } catch (error) {
      console.warn(
        "ITQuiz: pending study medal celebration failed",
        error
      );
    }
  }

  
  function goHome() {
    session = null;
    clearError();
    showScreen(home);
    focusHeading("home-title");

    // 回答中には出さず、ホームに戻ってから表示します。
    void showPendingStudyAwards();
  }

  function modeTitle() {
    if (session.mode === "challenge") {
      return "100問連続チャレンジ！！";
    }

    if (session.mode === "genre") {
      return `ジャンル別10問チャレンジ！！：${session.genre}`;
    }

    return "全ジャンル10問チャレンジ！！";
  }

  function startSession(mode, genre = "") {
    clearError();

    const candidates = mode === "genre"
      ? pool.filter((question) => question.genre === genre)
      : pool;

    const requiredCount = mode === "challenge" ? 100 : 10;

    if (candidates.length < requiredCount) {
      showError(
        `開始には、異なる問題IDの問題が${requiredCount}問必要です。` +
        `現在は${candidates.length}問です。`
      );
      return;
    }

    let selectedQuestions;

    try {
      selectedQuestions = mode === "genre"
        ? selectGenreQuestions(candidates, genre, requiredCount)
        : shuffled(candidates).slice(0, requiredCount);
    } catch (error) {
      console.warn("ITQuiz: question selection failed", error);

      showError(
        error.message ||
        "出題する問題を選択できませんでした。"
      );
      return;
    }

    session = {
      id: makeSessionId(),
      mode,
      genre,
      questions: selectedQuestions,
      answers: [],
      index: 0,
      correctCount: 0,
      finished: false,
      saveResult: null
    };

    showScreen(quiz);
    renderQuestion();
  }

  function renderQuestion() {
    const question = session.questions[session.index];
    const isChallenge = session.mode === "challenge";

    get("mode-title").textContent = modeTitle();

    get("progress").textContent = isChallenge
      ? `${session.index + 1} / 100 問｜連続正解 ${session.correctCount}問`
      : `${session.index + 1} / 10 問`;

    get("prompt").textContent = question.prompt;

    optionsBox.replaceChildren();
    confirmButton.disabled = true;

    confirmButton.textContent =
      !isChallenge && session.index === session.questions.length - 1
        ? "結果を見る"
        : "次へ";

    question.options.forEach((text, index) => {
      const label = document.createElement("label");
      label.className = "option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "answer";
      radio.value = letters[index];
      radio.required = true;

      radio.addEventListener("change", () => {
        confirmButton.disabled = false;
      });

      const caption = document.createElement("span");
      caption.textContent = `${letters[index]}. ${text}`;

      label.append(radio, caption);
      optionsBox.append(label);
    });

    window.scrollTo(0, 0);
    focusHeading("progress");
  }

  function answerText(question, letter) {
    const index = letters.indexOf(letter);
    return `${letter}. ${question.options[index]}`;
  }

  function addParagraph(parent, text, className = "") {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;

    if (className) {
      paragraph.className = className;
    }

    parent.append(paragraph);
    return paragraph;
  }

  function makeReview(question, chosen, number) {
    const correct = chosen === question.answer;
    const article = document.createElement("article");

    // 背景色は、次のindex.html更新で適用します。
    article.className = correct
      ? "review review-correct"
      : "review review-incorrect";

    const heading = document.createElement("h3");

    heading.textContent =
      `${number}. ${correct ? "○ 正解" : "× 不正解"}\n` +
      question.prompt;

    article.append(heading);

    addParagraph(
      article,
      `自分の回答：${answerText(question, chosen)}`
    );

    addParagraph(
      article,
      `正解：${answerText(question, question.answer)}`
    );

    addParagraph(article, `解説：${question.explanation}`);

    return article;
  }

  /*
   * 100問で10問以上の回答を確定したら、
   * 終了前でも学習日を保存します。
   * 回答数や自己ベストの保存とは分けて扱います。
   */
  function saveChallengeStudyDay() {
    if (
      !session ||
      session.mode !== "challenge" ||
      session.answers.length < 10
    ) {
      return;
    }

    try {
      if (
        !storage ||
        typeof storage.recordChallengeStudyDay !== "function"
      ) {
        throw new Error("学習日の途中保存機能が未接続です。");
      }

      const saved = storage.recordChallengeStudyDay(session);

      if (!saved || !saved.ok) {
        showError(
          saved && saved.message
            ? saved.message
            : "学習日を保存できませんでした。"
        );
      }
    } catch (error) {
      console.warn("ITQuiz: study day save failed", error);

      showError(
        "学習日を途中保存できませんでした。" +
        "このまま終了せずにページを閉じると、" +
        "今回の学習日が記録されない可能性があります。"
      );
    }
  }

  
  function saveSession() {
    if (!storage) {
      return {
        ok: false,
        message:
          "保存機能が未接続のため、この回の成績は保存されていません。"
      };
    }

    try {
      return storage.recordCompletedSession(session);
    } catch (error) {
      console.warn("ITQuiz: session save failed", error);

      return {
        ok: false,
        message:
          "成績保存中にエラーが発生しました。" +
          "この回の成績は保存できていない可能性があります。"
      };
    }
  }

  function showSaveStatus(saveResult) {
    const message = get("result-message");
    message.replaceChildren();

    addParagraph(message, modeTitle());

    addParagraph(
      message,
      saveResult.ok
        ? "成績をこのブラウザーに保存しました。"
        : saveResult.message,
      saveResult.ok ? "save-success" : "save-warning"
    );
  }

  function finishTenQuestions() {
    session.finished = true;
    session.saveResult = saveSession();

    get("result-title").textContent = "10問の結果";

    get("score").textContent = session.correctCount === 10
      ? "10 / 10 PERFECT!"
      : `${session.correctCount} / 10`;

    showSaveStatus(session.saveResult);

    const reviews = get("reviews");
    reviews.replaceChildren();

    session.questions.forEach((question, index) => {
      reviews.append(
        makeReview(question, session.answers[index], index + 1)
      );
    });

    showScreen(result);
    focusHeading("result-title");
  }

  function readChallengeBest() {
    if (!storage) return null;

    try {
      if (storage.getLoadError()) return null;

      return storage.getState().challenge.bestCorrectStreak;
    } catch (error) {
      console.warn("ITQuiz: best record read failed", error);
      return null;
    }
  }

  function finishChallenge(failedQuestion = null) {
    session.finished = true;
    session.saveResult = saveSession();

    const saved = session.saveResult;
    const cleared = failedQuestion === null;

    get("result-title").textContent = cleared
      ? "100問連続チャレンジ達成"
      : "100問連続チャレンジ終了";

    get("score").textContent = cleared
      ? "🏆 100 / 100 COMPLETE!"
      : `今回の連続正解　${session.correctCount}問`;

    showSaveStatus(saved);

    const message = get("result-message");

    if (cleared) {
      addParagraph(message, "今回の連続正解　100問");
    }

    if (saved.ok) {
      addParagraph(
        message,
        `自己ベスト　${saved.state.challenge.bestCorrectStreak}問`,
        "best-record"
      );

      // 保存でき、過去最高を超えた場合だけ表示します。
      if (saved.newChallengeRecord) {
        addParagraph(message, "NEW RECORD!", "new-record");
      }
    } else {
      const previousBest = readChallengeBest();

      if (previousBest === null) {
        addParagraph(
          message,
          "自己ベスト　取得できませんでした",
          "best-record"
        );
      } else {
        addParagraph(
          message,
          `保存済みの自己ベスト　${previousBest}問`,
          "best-record"
        );
      }
    }

    const reviews = get("reviews");
    reviews.replaceChildren();

    // 不正解時は、その問題だけを表示します。
    // 回答数は結果画面に表示しません。
    if (failedQuestion) {
      const chosen = session.answers[session.answers.length - 1];

      reviews.append(
        makeReview(failedQuestion, chosen, session.index + 1)
      );
    }

    showScreen(result);
    focusHeading("result-title");
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!session || session.finished || quiz.hidden) return;

    const selected = form.querySelector(
      'input[name="answer"]:checked'
    );

    if (!selected) return;

    confirmButton.disabled = true;

    const question = session.questions[session.index];
    const correct = selected.value === question.answer;

    session.answers.push(selected.value);

    if (correct) {
      session.correctCount++;
    }

    // 不正解で終了する場合も含め、回答確定後に保存します。
    saveChallengeStudyDay();

    if (session.mode === "challenge" && !correct) {
      finishChallenge(question);
      return;
    }

    session.index++;

    if (session.index === session.questions.length) {
      if (session.mode === "challenge") {
        finishChallenge();
      } else {
        finishTenQuestions();
      }

      return;
    }

    // 10問モードでは、回答中に正誤を表示しません。
    renderQuestion();
  });

  get("start-random").addEventListener("click", () => {
    startSession("random");
  });

  get("start-genre").addEventListener("click", () => {
    startSession("genre", genreSelect.value);
  });

  get("start-challenge").addEventListener("click", () => {
    startSession("challenge");
  });

  get("open-achievements").addEventListener("click", () => {
    clearError();
    showScreen(achievements);
    focusHeading("achievements-title");
  });

  get("quit").addEventListener("click", () => {
    const message =
      session && session.mode === "challenge"
        ? "この回をやめてホームへ戻りますか？" +
          "途中の回答・連続正解記録は保存されません。" +
          "10問以上回答して学習日の保存が成功していれば、" +
          "学習日は残ります。"
        : "この回をやめてホームへ戻りますか？" +
          "途中の回答は保存されません。";

    if (window.confirm(message)) {
      goHome();
    }
  });

  document.querySelectorAll("[data-home]").forEach((button) => {
    button.addEventListener("click", goHome);
  });

  const startButtonIds = [
    "start-random",
    "start-genre",
    "start-challenge"
  ];

  // 読み込み完了まで出題を開始できないようにします。
  for (const id of startButtonIds) {
    get(id).disabled = true;
  }

  genreSelect.disabled = true;

  let dataLoadMessage = "";

  /*
   * loaderが接続されている場合は、本番JSONの読み込みを待ちます。
   * 読み込みに失敗しても、ダミーデータへは戻しません。
   *
   * loader未接続の準備段階では、従来のデータを使用します。
   */
  if (window.ITQUIZ_DATA_READY !== undefined) {
    data = null;

    try {
      const loaded = await window.ITQUIZ_DATA_READY;

      if (loaded && loaded.ok) {
        data = loaded.data;
      } else {
        dataLoadMessage = loaded && loaded.message
          ? loaded.message
          : "問題データを読み込めませんでした。";
      }
    } catch (error) {
      console.warn("ITQuiz: data initialization failed", error);

      dataLoadMessage =
        "問題データの準備中にエラーが発生しました。" +
        "再読み込みしてください。";
    }
  }

  if (
    !data ||
    data.schemaVersion !== 1 ||
    !Array.isArray(data.questions) ||
    data.questions.length === 0
  ) {
    get("data-summary").textContent =
      "問題データを読み込めませんでした。";

    showError(
      dataLoadMessage ||
      "問題データを読み込めませんでした。" +
      "配信ファイルを確認して再読み込みしてください。"
    );

    return;
  }

  pool = uniqueQuestions(data.questions);
  genreSelect.disabled = false;

  const genres = [
    ...new Set(pool.map((question) => question.genre))
  ].sort((a, b) => a.localeCompare(b, "ja"));

  genreSelect.replaceChildren();

  for (const genre of genres) {
    const option = document.createElement("option");
    option.value = genre;
    option.textContent = genre;
    genreSelect.append(option);
  }

  function updateGenreButton() {
    const count = pool.filter(
      (question) => question.genre === genreSelect.value
    ).length;

    get("start-genre").disabled = count < 10;

    get("genre-note").textContent = count >= 10
      ? `${count}問から、問題IDの重複なしで10問出題します。` +
        "現在の連続満点記録で、まだ出題されていない" +
        "学習ポイントを優先します。"
      : `このジャンルは${count}問です。開始には10問必要です。`;
  }

  genreSelect.addEventListener("change", updateGenreButton);
  updateGenreButton();

  get("start-random").disabled = pool.length < 10;
  get("start-challenge").disabled = pool.length < 100;

  get("data-summary").textContent =
    `収録問題：${pool.length}問・${genres.length}ジャンル`;

  get("challenge-note").textContent = pool.length >= 100
    ? "100問を問題IDの重複なしで出題。不正解でその回は終了します。"
    : `現在${pool.length}問です。開始には100問必要です。`;

  if (storage && storage.getLoadError()) {
    showError(storage.getLoadError());
  }
})();
