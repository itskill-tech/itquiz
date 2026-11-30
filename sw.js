"use strict";

/*
 * 本体ファイルを変更して配信するときは、
 * この版番号も必ず変更します。
 */
const CACHE_PREFIX = "itquiz-shell-";
const CACHE_NAME = `${CACHE_PREFIX}production-01`;

// GitHub Pagesの /itquiz/ 配下を基準にします。
const BASE_URL = new URL("./", self.location.href);

const APP_FILES = [
  "./index.html",
  "./theme.css?v=1",
  "./questions.json",
  "./questions-loader.js?v=1",
  "./storage-production.js?v=1",
  "./effects.js?v=4",
  "./medals.js?v=5",
  "./app.js?v=6",
  "./achievements.js?v=3",
  "./pwa-register.js?v=1",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png"
];

const APP_URLS = APP_FILES.map(
  (path) => new URL(path, BASE_URL).href
);

const APP_URL_SET = new Set(APP_URLS);

const INDEX_URL = new URL("./index.html", BASE_URL).href;

/*
 * 必要なファイルをすべて保存できた場合だけ、
 * 新しいService Workerのインストールを完了します。
 */
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    const requests = APP_URLS.map(
      (url) => new Request(url, { cache: "reload" })
    );

    await cache.addAll(requests);

    /*
     * skipWaiting()は呼びません。
     * 旧版を使用中のタブがある間は、
     * 新版への強制切り替えを行いません。
     */
  })());
});

/*
 * 新しい版が有効になってから旧キャッシュを削除します。
 * localStorageの成績には触れません。
 */
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();

    await Promise.all(
      names
        .filter(
          (name) =>
            name.startsWith(CACHE_PREFIX) &&
            name !== CACHE_NAME
        )
        .map((name) => caches.delete(name))
    );

    /*
     * clients.claim()は呼びません。
     * 開いているページの制御を途中で奪いません。
     */
  })());
});

async function readAppFile(url) {
  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match(url);

  if (response) {
    return response;
  }

  /*
   * 通常はインストール時に全件保存済みです。
   * 保存内容が失われた場合、新旧混在を避けるため
   * 一部のファイルだけをネットから補充しません。
   */
  return new Response(
    "オフライン用ファイルを読み込めませんでした。" +
    "通信を有効にし、アプリのタブをすべて閉じてから開き直してください。",
    {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store"
      }
    }
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== BASE_URL.origin) {
    return;
  }

  /*
   * 本体のURLだけ、保存済みindex.htmlで開きます。
   * テストページやデザイン見本には適用しません。
   */
  const isAppNavigation =
    request.mode === "navigate" &&
    (
      url.pathname === BASE_URL.pathname ||
      url.pathname === new URL("index.html", BASE_URL).pathname
    );

  if (isAppNavigation) {
    event.respondWith(readAppFile(INDEX_URL));
    return;
  }

  // 登録した本体ファイルは、同じ版のキャッシュから読みます。
  if (APP_URL_SET.has(url.href)) {
    event.respondWith(readAppFile(url.href));
  }

  // 対象外のURLは、通常のブラウザー通信に任せます。
});
