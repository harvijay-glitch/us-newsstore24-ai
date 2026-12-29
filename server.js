import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { timingSafeEqual } from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const MONGO_URI = process.env.MONGO_URI || "";
const GNEWS_API_KEY = process.env.GNEWS_API_KEY || "";
const CRON_SECRET = process.env.CRON_SECRET || "";
const DAILY_NEWS_LIMIT = 5;
const NEWS_RETENTION_DAYS = 7;
const NEWS_RETENTION_MS = NEWS_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const articleSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  category: { type: String, required: true },
  edition: { type: String, required: true },
  author: { type: String, required: true },
  readMin: { type: Number, default: 4 },
  views: { type: Number, default: 1200 },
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
  return Boolean(CRON_SECRET) &&
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer);
}

function getUtcDayStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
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
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/articles", async (_req, res) => {
  try {
    if (!(await connectDatabase())) return res.json([]);
    const articles = await Article.find({
      country: "US",
      sourceUrl: { $exists: true, $ne: "" },
      expiresAt: { $gt: new Date() }
    }).sort({ publishedAt: -1, createdAt: -1 }).lean();
    return res.json(articles);
  } catch (error) {
    console.error("MongoDB article read failed:", error.message);
    return res.status(503).json({ error: "Could not load current U.S. news" });
  }
});

app.get("/api/cron/import-us-news", async (req, res) => {
  if (!isAuthorizedCron(req)) return res.status(401).json({ error: "Unauthorized" });
  if (!GNEWS_API_KEY) return res.status(503).json({ error: "GNEWS_API_KEY is not configured" });

  try {
    if (!(await connectDatabase())) {
      return res.status(503).json({ error: "MONGO_URI is not configured" });
    }

    const now = new Date();
    const dayStart = getUtcDayStart(now);
    const importedToday = await Article.countDocuments({
      country: "US",
      importedAt: { $gte: dayStart }
    });
    const remaining = Math.max(0, DAILY_NEWS_LIMIT - importedToday);
    if (!remaining) return res.json({ imported: 0, dailyLimit: DAILY_NEWS_LIMIT, message: "Daily limit reached" });

    const url = new URL("https://gnews.io/api/v4/top-headlines");
    url.search = new URLSearchParams({
      category: "nation",
      country: "us",
      lang: "en",
      max: "10",
      apikey: GNEWS_API_KEY
    }).toString();

    const response = await fetch(url);
    if (!response.ok) {
      console.error("GNews request failed:", response.status);
      return res.status(502).json({ error: "U.S. news provider request failed" });
    }
    const feed = await response.json();
    if (!Array.isArray(feed.articles)) {
      return res.status(502).json({ error: "U.S. news provider returned an invalid response" });
    }

    let imported = 0;
    for (const article of feed.articles) {
      if (imported >= remaining) break;
      if (!isEligibleFeedArticle(article)) continue;

      const sourceUrl = String(article.url);
      if (await Article.exists({ sourceUrl })) continue;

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
          category: "U.S. News",
          edition: "National",
          author: article.source.name || "News source",
          readMin: 1,
          views: 0,
          featured: imported === 0,
          image: "",
          summary,
          body: summary,
          country: "US",
          source: String(article.source.name || "News source"),
          sourceUrl,
          publishedAt,
          importedAt: now,
          expiresAt: new Date(now.getTime() + NEWS_RETENTION_MS)
        });
        imported += 1;
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }

    return res.json({
      imported,
      dailyLimit: DAILY_NEWS_LIMIT,
      expiresAfterDays: NEWS_RETENTION_DAYS
    });
  } catch (error) {
    console.error("U.S. news import failed:", error.message);
    return res.status(500).json({ error: "U.S. news import failed" });
  }
});

app.post("/api/ai/ask", async (req, res) => {
  const prompt = String(req.body?.prompt || "").trim();
  if (!prompt) return res.status(400).json({ error: "Prompt is required" });

  if (!GEMINI_API_KEY) {
    return res.json({
      source: "fallback",
      reply: "Add GEMINI_API_KEY to .env for live Gemini AI responses."
    });
  }

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }]
        })
      }
    );
    const data = await r.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "No response.";
    res.json({ source: "gemini", reply });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  app.listen(PORT, () => console.log(`US NewsStore24 AI running at http://localhost:${PORT}`));
}

export default app;
