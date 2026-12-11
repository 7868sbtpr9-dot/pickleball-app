/* 匹克球 App Shell Service Worker
 * 目标：首次打开完成缓存，之后的打开直接命中本地缓存，接近秒开。
 * 策略：
 *   - 页面导航（app shell）与 iframe 文档：stale-while-revalidate
 *   - JS / CSS / 字体 / 图片：cache-first + 后台更新
 *   - /api/ 一律直连，保证数据实时
 * 修改本文件后请递增 CACHE_VERSION 以清空旧缓存。
 */

const CACHE_VERSION = "v1";
const SHELL_CACHE = `pickleball-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `pickleball-assets-${CACHE_VERSION}`;
const SHELL_KEY = new URL("/__app_shell__", self.location.origin).toString();
const SHELL_URL = "/";

// 只保留内容相关头，去掉 content-encoding / content-length 等传输层头，
// 避免缓存把已解压的响应体与压缩头一起回放导致乱码。
async function sanitize(response) {
  const headers = new Headers();
  for (const key of ["content-type", "content-language", "last-modified", "etag"]) {
    const value = response.headers.get(key);
    if (value) headers.set(key, value);
  }
  const body = await response.arrayBuffer();
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

async function remember(cache, key, response) {
  if (!response || !response.ok) return;
  try {
    await cache.put(key, await sanitize(response.clone()));
  } catch {
    // 缓存失败不影响本次返回
  }
}

async function staleWhileRevalidate(event, key, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(key);
  const update = fetch(event.request, { cache: "no-cache" })
    .then((response) => {
      void remember(cache, key, response);
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(update);
    return cached;
  }
  const response = await update;
  if (response) return response;
  return new Response("当前处于离线状态，请联网后重试", {
    status: 503,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

async function cacheFirst(event, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request);
  if (cached) {
    event.waitUntil(
      fetch(event.request)
        .then((response) => remember(cache, event.request, response))
        .catch(() => undefined),
    );
    return cached;
  }
  try {
    const response = await fetch(event.request);
    void remember(cache, event.request, response);
    return response;
  } catch {
    return new Response("", { status: 504, statusText: "Gateway Timeout" });
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(SHELL_CACHE);
        const response = await fetch(SHELL_URL, { cache: "reload" });
        await remember(cache, SHELL_KEY, response);
      } catch {
        // 首次安装时网络失败也没关系，页面加载时会顺便缓存
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("pickleball-") && key !== SHELL_CACHE && key !== ASSET_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  // 顶层的页面导航：统一用一份 app shell（Expo 的所有路由共用同一份 HTML）
  if (request.mode === "navigate" && !url.pathname.endsWith(".html")) {
    event.respondWith(staleWhileRevalidate(event, SHELL_KEY, SHELL_CACHE));
    return;
  }

  // iframe 文档（例如双打发球演示页）
  if (request.destination === "document") {
    event.respondWith(staleWhileRevalidate(event, request, ASSET_CACHE));
    return;
  }

  if (["script", "style", "font", "image"].includes(request.destination)) {
    event.respondWith(cacheFirst(event, ASSET_CACHE));
  }
});
