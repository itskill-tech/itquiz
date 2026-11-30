(() => {
  "use strict";

  // 非対応ブラウザーでは、通常のWebアプリとして使います。
  if (!("serviceWorker" in navigator)) {
    return;
  }

  async function registerServiceWorker() {
    try {
      const registration = await navigator.serviceWorker.register(
        "./sw.js",
        {
          scope: "./",
          updateViaCache: "none"
        }
      );

      /*
       * 新しい版が見つかっても、ここでは強制適用しません。
       * 回答中の再読み込みも行いません。
       *
       * オフライン用ファイルの保存や、
       * 更新版への切り替えはsw.js側で管理します。
       */
      console.info(
        "ITQuiz: Service Worker registered",
        registration.scope
      );
    } catch (error) {
      /*
       * 登録に失敗しても、本体の起動や成績保存を止めません。
       * オンラインでは通常のWebアプリとして使えます。
       */
      console.warn(
        "ITQuiz: Service Worker registration failed",
        error
      );
    }
  }

  if (document.readyState === "complete") {
    void registerServiceWorker();
  } else {
    window.addEventListener(
      "load",
      () => {
        void registerServiceWorker();
      },
      { once: true }
    );
  }
})();
