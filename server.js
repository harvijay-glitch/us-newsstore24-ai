import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { timingSafeEqual } from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable("x-powered-by");
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || "";
const GNEWS_API_KEY = process.env.GNEWS_API_KEY || "";
const CRON_SECRET = process.env.CRON_SECRET || "";
const PUBLIC_NEWS_API_URL = "https://newsfoxe.com/api/articles";
const DAILY_CATEGORY_LIMIT = 10;
const PUBLISHER_IMAGE_BACKFILL_LIMIT = 10;
const NEWS_RETENTION_DAYS = 7;
const NEWS_RETENTION_MS = NEWS_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const PUBLISHER_IMAGE_HOSTS = ["accuweather.com", "cbsnews.com", "newsweek.com", "vaticannews.va"];
const GNEWS_FEEDS = [
  { label: "U.S. News", providerCategory: "nation" },
  { label: "Politics", providerCategory: "nation", query: "politics" },
  { label: "Business", providerCategory: "business" },
  { label: "Technology", providerCategory: "technology" },
  { label: "Sports", providerCategory: "sports" },
  { label: "Health", providerCategory: "health" },
  { label: "Science", providerCategory: "science" },
  { label: "Entertainment", providerCategory: "entertainment" }
];
const WEATHER_LOCATIONS = [
  { name: "New York", latitude: 40.7128, longitude: -74.006 },
  { name: "Washington", latitude: 38.9072, longitude: -77.0369 },
  { name: "Chicago", latitude: 41.8781, longitude: -87.6298 },
  { name: "Los Angeles", latitude: 34.0522, longitude: -118.2437 }
];
const MARKET_INDEXES = [
  { name: "S&P 500", symbol: "^GSPC" },
  { name: "Dow Jones", symbol: "^DJI" },
  { name: "Nasdaq Composite", symbol: "^IXIC" }
];

function isLocalReadOnlyProxyEnabled() {
  return process.env.LOCAL_NEWS_API_PROXY === "true" && process.env.NODE_ENV !== "production";
}

function describeWeatherCode(code) {
  if (code === 0) return "Clear";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67].includes(code)) return "Rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([85, 86].includes(code)) return "Snow showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorms";
  return "Conditions unavailable";
}

async function fetchCurrentWeather() {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: WEATHER_LOCATIONS.map(location => location.latitude).join(","),
    longitude: WEATHER_LOCATIONS.map(location => location.longitude).join(","),
    current: "temperature_2m,apparent_temperature,weather_code",
    temperature_unit: "fahrenheit",
    timezone: "auto"
  }).toString();

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);

  const results = await response.json();
  if (!Array.isArray(results) || results.length !== WEATHER_LOCATIONS.length) {
    throw new Error("Open-Meteo returned an invalid response");
  }

  const locations = results.map((result, index) => {
    const current = result?.current;
    if (
      typeof current?.temperature_2m !== "number" || !Number.isFinite(current.temperature_2m) ||
      typeof current.apparent_temperature !== "number" || !Number.isFinite(current.apparent_temperature) ||
      typeof current.weather_code !== "number" || !Number.isFinite(current.weather_code) ||
      typeof current.time !== "string"
    ) {
      throw new Error("Open-Meteo returned invalid current conditions");
    }

    return {
      name: WEATHER_LOCATIONS[index].name,
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      condition: describeWeatherCode(current.weather_code)
    };
  });

  return { locations, fetchedAt: new Date().toISOString() };
}

async function fetchMarketQuote(index) {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(index.symbol)}`);
  url.search = new URLSearchParams({ range: "1d", interval: "1d" }).toString();
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`Yahoo Finance returned ${response.status} for ${index.symbol}`);

  const payload = await response.json();
  const metadata = payload?.chart?.result?.[0]?.meta;
  const price = metadata?.regularMarketPrice;
  const previousClose = metadata?.chartPreviousClose;
  const marketTime = metadata?.regularMarketTime;
  if (
    typeof price !== "number" || !Number.isFinite(price) ||
    typeof previousClose !== "number" || !Number.isFinite(previousClose) || previousClose === 0 ||
    typeof marketTime !== "number" || !Number.isFinite(marketTime)
  ) {
    throw new Error(`Yahoo Finance returned invalid data for ${index.symbol}`);
  }

  const change = price - previousClose;
  return {
    name: index.name,
    symbol: index.symbol,
    price,
    change,
    changePercent: change / previousClose * 100,
    updatedAt: new Date(marketTime * 1000).toISOString()
  };
}

const articleSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  category: { type: String, required: true },
  edition: { type: String, required: true },
  author: { type: String, required: true },
  readMin: { type: Number, default: 4 },
  views: { type: Number, select: false },
  featured: { type: Boolean, default: false },
  image: { type: String, default: "" },
  summary: { type: String, default: "" },
  body: { type: String, default: "" },
  country: { type: String, default: "" },
  source: { type: String, default: "" },
  sourceUrl: { type: String, unique: true, sparse: true },
  publishedAt: { type: Date },
  importedAt: { type: Date },
  expiresAt: { type: Date }
}, { timestamps: true });

const Article = mongoose.models.Article || mongoose.model("Article", articleSchema);
Article.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

async function connectDatabase() {
  if (!MONGO_URI) return false;
  if (mongoose.connection.readyState === 1) return true;
  await mongoose.connect(MONGO_URI);
  await Article.collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return true;
}

function isAuthorizedCron(req) {
  const authorization = req.get("authorization") || "";
  const expected = `Bearer ${CRON_SECRET}`;
  const providedBuffer = Buffer.from(authorization);
  const expectedBuffer = Buffer.from(expected);
  const authorized = Boolean(CRON_SECRET) &&
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer);
  if (!authorized) {
    console.warn("Cron authorization rejected:", {
      secretConfigured: Boolean(CRON_SECRET),
      authorizationProvided: Boolean(authorization),
      expectedLength: expectedBuffer.length,
      providedLength: providedBuffer.length
    });
  }
  return authorized;
}

function getUtcDayStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function buildGNewsFeedUrl(feed, apiKey, limit = DAILY_CATEGORY_LIMIT) {
  const url = new URL("https://gnews.io/api/v4/top-headlines");
  const parameters = new URLSearchParams({
    category: feed.providerCategory,
    country: "us",
    lang: "en",
    max: String(limit),
    apikey: apiKey
  });
  if (feed.query) parameters.set("q", feed.query);
  url.search = parameters.toString();
  return url;
}

export function getHttpsImageUrl(image) {
  return typeof image === "string" && /^https:\/\//i.test(image) ? image : "";
}

function getTrustedPublisherPageUrl(sourceUrl) {
  try {
    const pageUrl = new URL(sourceUrl);
    const trustedHost = PUBLISHER_IMAGE_HOSTS.some(host =>
      pageUrl.hostname === host || pageUrl.hostname.endsWith(`.${host}`)
    );
    return pageUrl.protocol === "https:" && trustedHost ? pageUrl : null;
  } catch {
    return null;
  }
}

export function getPublisherImageUrl(sourceUrl, html) {
  const pageUrl = getTrustedPublisherPageUrl(sourceUrl);
  if (!pageUrl) return "";

  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    if (!/(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["']/i.test(tag)) continue;
    const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!content) continue;

    try {
      const imageUrl = new URL(content.replace(/&amp;/g, "&"), pageUrl);
      if (imageUrl.protocol === "https:") return imageUrl.href;
    } catch {
      continue;
    }
  }
  return "";
}

async function backfillPublisherImages(now) {
  const articles = await Article.find({
    country: "US",
    sourceUrl: { $exists: true, $ne: "" },
    expiresAt: { $gt: now },
    image: { $in: ["", null] }
  }).select({ sourceUrl: 1 }).limit(PUBLISHER_IMAGE_BACKFILL_LIMIT).lean();

  const results = await Promise.all(articles.map(async article => {
    const pageUrl = getTrustedPublisherPageUrl(article.sourceUrl);
    if (!pageUrl) return { lookedUp: false, updated: 0 };

    try {
      const response = await fetch(pageUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) {
        console.error("Publisher image lookup failed:", pageUrl.hostname, response.status);
        return { lookedUp: true, updated: 0 };
      }

      const image = getPublisherImageUrl(article.sourceUrl, await response.text());
      if (!image) return { lookedUp: true, updated: 0 };

      const updateResult = await Article.updateOne({
        _id: article._id,
        image: { $in: ["", null] }
      }, { $set: { image } });
      return { lookedUp: true, updated: updateResult.modifiedCount };
    } catch (error) {
      console.error("Publisher image lookup failed:", pageUrl.hostname, error.message);
      return { lookedUp: true, updated: 0 };
    }
  }));

  return {
    imagesUpdated: results.reduce((count, result) => count + result.updated, 0),
    imageLookups: results.filter(result => result.lookedUp).length
  };
}

export function isEligibleFeedArticle(article) {
  const sourceCountry = typeof article?.source?.country === "string"
    ? article.source.country.toLowerCase()
    : "";

  return (!sourceCountry || sourceCountry === "us") &&
    (!article?.lang || article.lang === "en") &&
    Boolean(article?.title) &&
    typeof article?.url === "string" &&
    /^https:\/\//i.test(article.url);
}

app.use(express.json({ limit: "1mb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/articles", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (isLocalReadOnlyProxyEnabled()) {
    try {
      const response = await fetch(PUBLIC_NEWS_API_URL, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error(`Public news API returned ${response.status}`);

      const articles = await response.json();
      if (!Array.isArray(articles)) throw new Error("Public news API returned an invalid response");

      res.setHeader("X-News-Feed-Mode", "read-only");
      return res.json(articles
        .filter(article => article?.country === "US" && article.sourceUrl)
        .map(({ views, ...article }) => article));
    } catch (error) {
      console.error("Local read-only news proxy failed:", error.message);
      return res.status(502).json({ error: "Live U.S. news feed is unavailable" });
    }
  }

  try {
    if (!(await connectDatabase())) {
      return res.status(503).json({ error: "News database is not configured" });
    }
    const articles = await Article.find({
      country: "US",
      sourceUrl: { $exists: true, $ne: "" },
      expiresAt: { $gt: new Date() }
    }).select("-views").sort({ publishedAt: -1, createdAt: -1 }).lean();
    return res.json(articles);
  } catch (error) {
    console.error("MongoDB article read failed:", error.message);
    return res.status(503).json({ error: "Could not load current U.S. news" });
  }
});

app.get("/api/weather", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const weather = await fetchCurrentWeather();
    res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=1800");
    return res.json(weather);
  } catch (error) {
    console.error("Weather data request failed:", error.message);
    return res.status(502).json({ error: "Current weather is temporarily unavailable" });
  }
});

app.get("/api/markets", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const quotes = await Promise.all(MARKET_INDEXES.map(fetchMarketQuote));
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return res.json({ quotes });
  } catch (error) {
    console.error("Market data request failed:", error.message);
    return res.status(502).json({ error: "Market data is temporarily unavailable" });
  }
});

app.post("/api/articles/:id/view", (_req, res) => {
  return res.status(410).json({ error: "Article view counts are disabled" });
});

app.get("/api/cron/import-us-news", async (req, res) => {
  if (!isAuthorizedCron(req)) return res.status(401).json({ error: "Unauthorized" });
  if (isLocalReadOnlyProxyEnabled()) {
    return res.status(503).json({ error: "News imports are disabled in read-only proxy mode" });
  }
  if (!GNEWS_API_KEY) return res.status(503).json({ error: "GNEWS_API_KEY is not configured" });

  try {
    if (!(await connectDatabase())) {
      return res.status(503).json({ error: "MONGO_URI is not configured" });
    }

    const now = new Date();
    const dayStart = getUtcDayStart(now);
    const publisherBackfill = await backfillPublisherImages(now);
    let imagesUpdated = publisherBackfill.imagesUpdated;
    let imageLookups = publisherBackfill.imageLookups;
    let imported = 0;
    let existingArticlesMatched = 0;
    const failedCategories = [];
    const dailyCounts = await Promise.all(GNEWS_FEEDS.map(async feed => ({
      feed,
      importedToday: await Article.countDocuments({
        country: "US",
        category: feed.label,
        importedAt: { $gte: dayStart }
      })
    })));
    const feedResults = await Promise.all(dailyCounts.map(async ({ feed, importedToday }) => {
      const remaining = Math.max(0, DAILY_CATEGORY_LIMIT - importedToday);
      if (!remaining) return { feed, remaining, articles: [] };

      try {
        const response = await fetch(buildGNewsFeedUrl(feed, GNEWS_API_KEY, remaining), {
          signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) {
          return { feed, remaining, error: `GNews returned ${response.status}` };
        }

        const result = await response.json();
        if (!Array.isArray(result?.articles)) {
          return { feed, remaining, error: "GNews returned an invalid response" };
        }
        return { feed, remaining, articles: result.articles };
      } catch (error) {
        return { feed, remaining, error: error.message };
      }
    }));

    for (const result of feedResults) {
      if (result.error) {
        console.error(`GNews request failed for ${result.feed.label}:`, result.error);
        failedCategories.push(result.feed.label);
        continue;
      }

      let categoryImported = 0;
      for (const article of result.articles) {
        if (typeof article?.url !== "string" || !/^https:\/\//i.test(article.url)) continue;

        const sourceUrl = String(article.url);
        const image = getHttpsImageUrl(article.image);
        const existingArticle = await Article.findOne({ sourceUrl });
        if (existingArticle) {
          existingArticlesMatched += 1;
          if (!getHttpsImageUrl(existingArticle.image) && image) {
            existingArticle.image = image;
            await existingArticle.save();
            imagesUpdated += 1;
          }
          continue;
        }
        if (!isEligibleFeedArticle(article)) continue;
        if (categoryImported >= result.remaining) break;

        const description = String(article.description || "").trim();
        const title = String(article.title).trim();
        const summary = description
          ? description.slice(0, 250)
          : title;
        const parsedPublishedAt = article.publishedAt ? new Date(article.publishedAt) : now;
        const publishedAt = Number.isNaN(parsedPublishedAt.getTime()) ? now : parsedPublishedAt;

        try {
          await Article.create({
            id: `gnews-${article.id || Buffer.from(sourceUrl).toString("base64url").slice(0, 48)}`,
            title,
            category: result.feed.label,
            edition: "National",
            author: article.source.name || "News source",
            readMin: 1,
            featured: imported === 0,
            image,
            summary,
            country: "US",
            source: String(article.source.name || "News source"),
            sourceUrl,
            publishedAt,
            importedAt: now,
            expiresAt: new Date(now.getTime() + NEWS_RETENTION_MS)
          });
          categoryImported += 1;
          imported += 1;
        } catch (error) {
          if (error?.code !== 11000) throw error;
        }
      }
    }

    const remainingBackfill = await backfillPublisherImages(now);
    imagesUpdated += remainingBackfill.imagesUpdated;
    imageLookups += remainingBackfill.imageLookups;

    console.info("U.S. news import completed:", {
      imported,
      imagesUpdated,
      existingArticlesMatched,
      imageLookups,
      failedCategories
    });

    return res.status(failedCategories.length ? 502 : 200).json({
      imported,
      imagesUpdated,
      dailyLimitPerCategory: DAILY_CATEGORY_LIMIT,
      expiresAfterDays: NEWS_RETENTION_DAYS,
      failedCategories
    });
  } catch (error) {
    console.error("U.S. news import failed:", error.message);
    return res.status(500).json({ error: "U.S. news import failed" });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  app.listen(PORT, () => console.log(`US NewsStore24 AI running at http://localhost:${PORT}`));
}

export default app;
