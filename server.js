import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const MONGO_URI = process.env.MONGO_URI || "";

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
  body: { type: String, default: "" }
}, { timestamps: true });

const Article = mongoose.models.Article || mongoose.model("Article", articleSchema);

async function connectDatabase() {
  if (!MONGO_URI) return false;
  if (mongoose.connection.readyState === 1) return true;
  await mongoose.connect(MONGO_URI);
  return true;
}

async function seedArticlesIfEmpty() {
  if (!(await connectDatabase())) return false;
  const count = await Article.countDocuments();
  if (count > 0) return true;
  const raw = fs.readFileSync(path.join(__dirname, "data", "articles.json"), "utf8");
  const articles = JSON.parse(raw);
  await Article.insertMany(articles);
  return true;
}

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/articles", async (_req, res) => {
  try {
    if (await seedArticlesIfEmpty()) {
      const articles = await Article.find({}).sort({ featured: -1, createdAt: -1 }).lean();
      return res.json(articles);
    }
  } catch (error) {
    console.error("MongoDB article read failed:", error.message);
  }

  try {
    const raw = fs.readFileSync(path.join(__dirname, "data", "articles.json"), "utf8");
    res.json(JSON.parse(raw));
  } catch {
    res.json([]);
  }
});

app.post("/api/articles", async (req, res) => {
  try {
    if (!(await connectDatabase())) {
      return res.status(503).json({ error: "MongoDB is not configured" });
    }
    const article = req.body;
    if (!article?.title || !article?.category || !article?.body) {
      return res.status(400).json({ error: "title, category, and body are required" });
    }
    const saved = await Article.create({
      id: article.id || `custom-${Date.now()}`,
      title: article.title,
      category: article.category,
      edition: article.edition || "National",
      author: article.author || "NewsStore24 Desk",
      readMin: article.readMin || 4,
      views: article.views || 1200,
      featured: Boolean(article.featured),
      image: article.image || "",
      summary: article.summary || String(article.body).slice(0, 145),
      body: article.body
    });
    res.status(201).json(saved);
  } catch (error) {
    res.status(500).json({ error: "Could not save article" });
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
