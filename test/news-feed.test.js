import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.MONGO_URI = "";
process.env.GNEWS_API_KEY = "";
process.env.CRON_SECRET = "test-cron-secret";
process.env.LOCAL_NEWS_API_PROXY = "";
process.env.NODE_ENV = "test";

const {
  buildGNewsFeedUrl,
  default: app,
  getHttpsImageUrl,
  getPublisherImageUrl,
  isEligibleFeedArticle
} = await import("../server.js");
let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test("news API reports when the feed database is not configured", async () => {
  const response = await fetch(`${baseUrl}/api/articles`);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "News database is not configured" });
});

test("local read-only proxy serves public articles and disables database writes", async () => {
  const originalFetch = globalThis.fetch;
  const originalProxySetting = process.env.LOCAL_NEWS_API_PROXY;
  const article = {
    id: "gnews-local-proxy",
    country: "US",
    sourceUrl: "https://example.com/story",
    title: "A public U.S. headline"
  };
  process.env.LOCAL_NEWS_API_PROXY = "true";
  globalThis.fetch = async (input, options) => {
    if (String(input) === "https://newsfoxe.com/api/articles") {
      assert.equal(options.headers.Accept, "application/json");
      return new Response(JSON.stringify([
        { ...article, views: 42 },
        { id: "non-us-story", country: "CA", sourceUrl: "https://example.com/foreign" },
        { id: "missing-source", country: "US" }
      ]), {
        headers: { "Content-Type": "application/json" }
      });
    }
    return originalFetch(input, options);
  };

  try {
    const response = await originalFetch(`${baseUrl}/api/articles`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-news-feed-mode"), "read-only");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), [article]);

    const viewResponse = await originalFetch(`${baseUrl}/api/articles/${article.id}/view`, { method: "POST" });
    assert.equal(viewResponse.status, 410);
    assert.deepEqual(await viewResponse.json(), { error: "Article view counts are disabled" });

    const importResponse = await originalFetch(`${baseUrl}/api/cron/import-us-news`, {
      headers: { Authorization: "Bearer test-cron-secret" }
    });
    assert.equal(importResponse.status, 503);
    assert.deepEqual(await importResponse.json(), { error: "News imports are disabled in read-only proxy mode" });
  } finally {
    globalThis.fetch = originalFetch;
    process.env.LOCAL_NEWS_API_PROXY = originalProxySetting;
  }
});

test("local read-only proxy reports upstream failures", async () => {
  const originalFetch = globalThis.fetch;
  const originalProxySetting = process.env.LOCAL_NEWS_API_PROXY;
  process.env.LOCAL_NEWS_API_PROXY = "true";
  globalThis.fetch = async (input, options) => {
    if (String(input) === "https://newsfoxe.com/api/articles") {
      return new Response("", { status: 503 });
    }
    return originalFetch(input, options);
  };

  try {
    const response = await originalFetch(`${baseUrl}/api/articles`);
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: "Live U.S. news feed is unavailable" });
  } finally {
    globalThis.fetch = originalFetch;
    process.env.LOCAL_NEWS_API_PROXY = originalProxySetting;
  }
});

test("weather endpoint returns current conditions for the configured U.S. cities", async () => {
  const originalFetch = globalThis.fetch;
  const weather = Array.from({ length: 4 }, (_, index) => ({
    current: {
      temperature_2m: 40 + index,
      apparent_temperature: 36 + index,
      weather_code: index === 0 ? 2 : 0,
      time: "2026-12-29T07:00"
    }
  }));
  globalThis.fetch = async (input, options) => {
    const url = new URL(String(input));
    if (url.hostname === "api.open-meteo.com") {
      assert.equal(url.searchParams.get("temperature_unit"), "celsius");
      assert.equal(url.searchParams.get("latitude"), "40.7128,38.9072,41.8781,34.0522");
      assert.equal(options.signal instanceof AbortSignal, true);
      return new Response(JSON.stringify(weather), {
        headers: { "Content-Type": "application/json" }
      });
    }
    return originalFetch(input, options);
  };

  try {
    const response = await originalFetch(`${baseUrl}/api/weather`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /s-maxage=600/);
    const data = await response.json();
    assert.deepEqual(data.locations.map(location => location.name), [
      "New York", "Washington", "Chicago", "Los Angeles"
    ]);
    assert.equal(data.locations[0].condition, "Partly cloudy");
    assert.equal(data.locations[0].temperature, 40);
    assert.equal(data.locations[0].feelsLike, 36);
    assert.ok(Number.isFinite(Date.parse(data.fetchedAt)));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("market endpoint returns snapshots for the selected indexes", async () => {
  const originalFetch = globalThis.fetch;
  const snapshots = {
    "^GSPC": { price: 6000, previousClose: 5900, time: 1798493812 },
    "^DJI": { price: 44000, previousClose: 44100, time: 1798493813 },
    "^IXIC": { price: 20000, previousClose: 19800, time: 1798493814 }
  };
  globalThis.fetch = async (input, options) => {
    const url = new URL(String(input));
    if (url.hostname === "query1.finance.yahoo.com") {
      const symbol = decodeURIComponent(url.pathname.split("/").pop());
      const snapshot = snapshots[symbol];
      assert.ok(snapshot, `Unexpected index symbol: ${symbol}`);
      assert.equal(url.searchParams.get("range"), "1d");
      assert.equal(options.headers["User-Agent"], "Mozilla/5.0");
      return new Response(JSON.stringify({
        chart: {
          result: [{
            meta: {
              regularMarketPrice: snapshot.price,
              chartPreviousClose: snapshot.previousClose,
              regularMarketTime: snapshot.time
            }
          }],
          error: null
        }
      }), {
        headers: { "Content-Type": "application/json" }
      });
    }
    return originalFetch(input, options);
  };

  try {
    const response = await originalFetch(`${baseUrl}/api/markets`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /s-maxage=60/);
    const data = await response.json();
    assert.deepEqual(data.quotes.map(quote => quote.name), [
      "S&P 500", "Dow Jones", "Nasdaq Composite"
    ]);
    assert.equal(data.quotes[0].change, 100);
    assert.ok(data.quotes[0].changePercent > 0);
    assert.equal(data.quotes[1].change, -100);
    assert.ok(data.quotes[1].changePercent < 0);
    assert.equal(data.quotes[0].updatedAt, new Date(1798493812 * 1000).toISOString());
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("weather and market endpoints report provider failures", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, options) => {
    const hostname = new URL(String(input)).hostname;
    if (hostname === "api.open-meteo.com" || hostname === "query1.finance.yahoo.com") {
      return new Response("", { status: 503 });
    }
    return originalFetch(input, options);
  };

  try {
    const weatherResponse = await originalFetch(`${baseUrl}/api/weather`);
    assert.equal(weatherResponse.status, 502);
    assert.deepEqual(await weatherResponse.json(), { error: "Current weather is temporarily unavailable" });

    const marketsResponse = await originalFetch(`${baseUrl}/api/markets`);
    assert.equal(marketsResponse.status, 502);
    assert.deepEqual(await marketsResponse.json(), { error: "Market data is temporarily unavailable" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("local read-only proxy cannot be enabled in production", async () => {
  const originalProxySetting = process.env.LOCAL_NEWS_API_PROXY;
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.LOCAL_NEWS_API_PROXY = "true";
  process.env.NODE_ENV = "production";

  try {
    const response = await fetch(`${baseUrl}/api/articles`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: "News database is not configured" });
  } finally {
    process.env.LOCAL_NEWS_API_PROXY = originalProxySetting;
    process.env.NODE_ENV = originalNodeEnv;
  }
});

test("responses include baseline security headers and hide Express details", async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-powered-by"), null);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(response.headers.get("permissions-policy"), "camera=(), microphone=(), geolocation=()");
});

test("article view counting is disabled", async () => {
  const response = await fetch(`${baseUrl}/api/articles/gnews-123/view`, { method: "POST" });
  assert.equal(response.status, 410);
  assert.deepEqual(await response.json(), { error: "Article view counts are disabled" });
});

test("public information and policy pages are available", async () => {
  const pages = [
    ["/about.html", "About NewsFoxe"],
    ["/privacy.html", "Privacy Policy"],
    ["/terms.html", "Terms of Use"],
    ["/disclaimer.html", "Disclaimer"],
    ["/editorial.html", "Editorial Policy"],
    ["/contact.html", "Contact &amp; Corrections"],
    ["/cookies.html", "Cookie &amp; Storage Policy"]
  ];

  for (const [path, heading] of pages) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 200, `${path} should be available`);
    assert.match(response.headers.get("content-type"), /text\/html/);
    assert.ok((await response.text()).includes(`<h1>${heading}</h1>`), `${path} should show its heading`);
  }
});

test("homepage footer omits the edition and tools panels", async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  const homepage = await response.text();
  const footer = homepage.slice(homepage.indexOf("<footer>"), homepage.indexOf("</footer>"));
  assert.ok(footer.length > 0);
  assert.doesNotMatch(footer, /<h4>Edition<\/h4>|<h4>Tools<\/h4>|National Desk|Reset reading preferences|footerSearchBtn/);
});

test("crawler discovery files list the public site and policy pages", async () => {
  const homepageResponse = await fetch(`${baseUrl}/`);
  assert.equal(homepageResponse.status, 200);
  const homepage = await homepageResponse.text();
  assert.ok(homepage.includes('<link rel="canonical" href="https://newsfoxe.com/" />'));
  assert.ok(homepage.includes('property="og:title"'));

  const robotsResponse = await fetch(`${baseUrl}/robots.txt`);
  assert.equal(robotsResponse.status, 200);
  assert.match(await robotsResponse.text(), /Sitemap: https:\/\/newsfoxe\.com\/sitemap\.xml/);

  const sitemapResponse = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sitemapResponse.status, 200);
  const sitemap = await sitemapResponse.text();
  for (const path of [
    "/",
    "/about.html",
    "/privacy.html",
    "/terms.html",
    "/disclaimer.html",
    "/editorial.html",
    "/contact.html",
    "/cookies.html"
  ]) {
    assert.ok(sitemap.includes(`https://newsfoxe.com${path}`), `${path} should be in the sitemap`);
  }
});

test("scheduled importer rejects requests without its secret", async () => {
  const response = await fetch(`${baseUrl}/api/cron/import-us-news`);
  assert.equal(response.status, 401);
});

test("scheduled importer reports when its news provider key is missing", async () => {
  const response = await fetch(`${baseUrl}/api/cron/import-us-news`, {
    headers: { Authorization: "Bearer test-cron-secret" }
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "GNEWS_API_KEY is not configured" });
});

test("feed accepts U.S.-filtered results when GNews omits source country metadata", () => {
  assert.equal(isEligibleFeedArticle({
    title: "A U.S. headline",
    lang: "en",
    url: "https://example.com/story",
    source: { name: "Example News" }
  }), true);
});

test("topic feed requests retain U.S. filtering and add their category query", () => {
  const politicsUrl = new URL(buildGNewsFeedUrl({
    providerCategory: "nation",
    query: "politics"
  }, "test-gnews-key", 4));
  assert.equal(politicsUrl.searchParams.get("category"), "nation");
  assert.equal(politicsUrl.searchParams.get("q"), "politics");
  assert.equal(politicsUrl.searchParams.get("country"), "us");
  assert.equal(politicsUrl.searchParams.get("lang"), "en");
  assert.equal(politicsUrl.searchParams.get("max"), "4");
  assert.equal(politicsUrl.searchParams.get("apikey"), "test-gnews-key");

  const sportsUrl = new URL(buildGNewsFeedUrl({ providerCategory: "sports" }, "test-gnews-key"));
  assert.equal(sportsUrl.searchParams.get("category"), "sports");
  assert.equal(sportsUrl.searchParams.get("q"), null);
});

test("feed rejects explicitly non-U.S. sources and non-HTTPS URLs", () => {
  const baseArticle = {
    title: "A U.S. headline",
    lang: "en",
    url: "https://example.com/story",
    source: { country: "ca" }
  };
  assert.equal(isEligibleFeedArticle(baseArticle), false);
  assert.equal(isEligibleFeedArticle({ ...baseArticle, source: {}, url: "http://example.com/story" }), false);
});

test("feed keeps HTTPS article images and ignores other image URLs", () => {
  const imageUrl = "https://images.example.com/story.jpg";
  assert.equal(getHttpsImageUrl(imageUrl), imageUrl);
  assert.equal(getHttpsImageUrl("http://images.example.com/story.jpg"), "");
  assert.equal(getHttpsImageUrl(undefined), "");
});

test("publisher image fallback accepts only HTTPS metadata from supported news sites", () => {
  const imageUrl = "https://assets1.cbsnewsstatic.com/photo.jpg";
  const html = `<meta property="og:image" content="${imageUrl}">`;
  assert.equal(getPublisherImageUrl("https://www.cbsnews.com/story", html), imageUrl);
  assert.equal(getPublisherImageUrl("http://www.cbsnews.com/story", html), "");
  assert.equal(getPublisherImageUrl("https://example.com/story", html), "");
  assert.equal(
    getPublisherImageUrl("https://www.cbsnews.com/story", '<meta property="og:image" content="http://images.example.com/photo.jpg">'),
    ""
  );
});
