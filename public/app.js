
const CATEGORIES = ["Top Stories", "U.S. News"];
const EDITIONS = ["National"];
const METROS = ["New York", "Washington, D.C.", "Los Angeles", "Chicago", "Austin", "Boston", "Seattle", "Miami"];

const STORAGE_KEY = "usns24_state_v1";
let state = loadState();
let readerArticleId = null;
let readerMode = "standard";
let readerFontPx = 16;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        articles: [],
        category: parsed.category || "Top Stories",
        edition: parsed.edition || "National",
        search: parsed.search || "",
        sort: parsed.sort || "latest",
        metro: parsed.metro || "",
        saved: Array.isArray(parsed.saved) ? parsed.saved : [],
        dark: Boolean(parsed.dark),
        savedOnly: false,
        pollVote: null
      };
    }
  } catch (_) {}
  return {
    articles: [],
    category: "Top Stories", edition: "National", search: "", sort: "latest",
    metro: "", saved: [], dark: false, savedOnly: false, pollVote: null
  };
}

function saveState() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {} }
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.remove("show"), 2200);
}
function updateClocks() {
  const now = new Date();
  const fmt = (tz) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(now);
  document.getElementById("clockEst").textContent = "EST " + fmt("America/New_York");
  document.getElementById("clockCst").textContent = "CST " + fmt("America/Chicago");
  document.getElementById("clockPst").textContent = "PST " + fmt("America/Los_Angeles");
  document.getElementById("todayDate").textContent = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
}
function filteredArticles() {
  let list = [...state.articles];
  if (state.savedOnly) list = list.filter(a => state.saved.includes(a.id));
  if (state.category !== "Top Stories") list = list.filter(a => a.category === state.category);
  if (state.metro) {
    const m = state.metro.toLowerCase();
    const matched = list.filter(a => (a.title + a.summary + a.body + a.edition).toLowerCase().includes(m));
    if (matched.length) list = matched;
  }
  if (state.search.trim()) {
    const q = state.search.trim().toLowerCase();
    list = list.filter(a => a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q) || a.category.toLowerCase().includes(q));
  }
  if (state.sort === "read") list.sort((a, b) => (b.views || 0) - (a.views || 0));
  if (state.sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
  return list;
}
function renderEditions() {
  const wrap = document.getElementById("editionPills");
  wrap.innerHTML = EDITIONS.map(ed => `<button class="edition-btn ${state.edition === ed ? "active" : ""}" data-ed="${ed}">${ed}</button>`).join("");
  wrap.querySelectorAll("button").forEach(btn => btn.onclick = () => { state.edition = btn.dataset.ed; saveState(); renderAll(); });
  document.getElementById("wireEditionLabel").textContent = state.edition;
}
function renderTabs() {
  const wrap = document.getElementById("categoryTabs");
  wrap.innerHTML = CATEGORIES.map(cat => {
    const count = cat === "Top Stories" ? state.articles.length : state.articles.filter(a => a.category === cat).length;
    return `<button class="tab-btn ${state.category === cat ? "active" : ""}" data-cat="${cat}">${cat}<span class="tab-count">${count}</span></button>`;
  }).join("");
  wrap.querySelectorAll("button").forEach(btn => btn.onclick = () => { state.category = btn.dataset.cat; state.savedOnly = false; saveState(); renderAll(); });
  document.getElementById("studioCat").innerHTML = CATEGORIES.filter(c => c !== "Top Stories").map(c => `<option>${c}</option>`).join("");
}
function renderBreaking() {
  const btn = document.getElementById("breakingBtn");
  const article = state.articles[0];
  btn.textContent = article?.title || "No recent U.S. headlines. News is checked daily.";
  btn.onclick = () => { if (article) openReader(article.id); };
}
function renderAmericanBrief() {
  const briefDate = document.getElementById("briefDate");
  briefDate.textContent = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  }).format(new Date()) + " • essential reads";

  const briefs = state.articles.slice(0, 3);
  document.getElementById("americanBriefGrid").innerHTML = briefs.map((article, index) => `
    <div class="brief-item" data-open="${escapeHTML(article.id)}">
      <div class="brief-number">${String(index + 1).padStart(2, "0")}</div>
      <div>
        <div class="brief-category">${escapeHTML(article.category)}</div>
        <h3 class="brief-title">${escapeHTML(article.title)}</h3>
      </div>
    </div>`).join("");
}
function cardHTML(a, compact = false) {
  const isSaved = state.saved.includes(a.id);
  const sourceUrl = /^https:\/\//i.test(a.sourceUrl || "") ? a.sourceUrl : "";
  const imageUrl = typeof a.image === "string" && /^https:\/\//i.test(a.image) ? a.image : "";
  const media = imageUrl
    ? `<img class="card-media" src="${escapeHTML(imageUrl)}" alt="${escapeHTML(a.title)}" loading="lazy" onerror="this.onerror=null;this.src='/news-image-placeholder.svg';this.alt='News image unavailable'" />`
    : `<img class="card-media placeholder-media" src="/news-image-placeholder.svg" alt="News image unavailable" loading="lazy" />`;
  return `
    <article class="card ${compact ? "compact" : ""}">
      ${media}
      <div class="card-body">
        <div class="kicker"><span>${escapeHTML(a.category)} &bull; ${escapeHTML(a.edition)}</span><span class="read-time">${a.readMin || 4} min read</span></div>
        <h3 class="${compact ? "headline-md" : "headline-lg"}" data-open="${escapeHTML(a.id)}">${escapeHTML(a.title)}</h3>
        <p class="summary">${escapeHTML(a.summary)}</p>
        <div class="card-footer"><span>By ${escapeHTML(a.author)}</span>${sourceUrl ? `<a href="${escapeHTML(sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ""}<button class="mini-btn ${isSaved ? "saved" : ""}" data-save="${escapeHTML(a.id)}">${isSaved ? "Saved" : "Save"}</button></div>
      </div>
    </article>`;
}
function renderHeroAndWire(list) {
  const pool = list.length ? list : state.articles;
  if (!pool.length) {
    document.getElementById("leadHero").innerHTML = "";
    document.getElementById("secondaryHero").innerHTML = "";
    document.getElementById("liveWireList").innerHTML = `<p class="summary">No current U.S. headlines. The feed checks once a day.</p>`;
    return;
  }
  const lead = pool.find(a => a.featured) || pool[0];
  document.getElementById("leadHero").innerHTML = cardHTML(lead, false);
  document.getElementById("secondaryHero").innerHTML = pool.filter(a => a.id !== lead.id).slice(0, 2).map(a => cardHTML(a, true)).join("");
  document.getElementById("liveWireList").innerHTML = state.articles.slice(0, 7).map((a, i) => `
    <div class="wire-item" data-open="${escapeHTML(a.id)}">
      <div class="wire-meta">${escapeHTML(a.source)} &bull; ${escapeHTML(a.category)}</div>
      <div class="wire-head">${escapeHTML(a.title)}</div>
    </div>`).join("");
}
function renderDispatches(list) {
  const grid = document.getElementById("dispatchesGrid");
  document.getElementById("feedHeading").textContent = state.savedOnly ? "Saved Reading List" : state.category === "Top Stories" ? "Latest American Dispatches" : `${state.category} Dispatches`;
  document.getElementById("resetFiltersBtn").style.display = (state.savedOnly || state.category !== "Top Stories" || state.search.trim() || state.metro) ? "inline-block" : "none";
  grid.innerHTML = list.length ? list.map(a => cardHTML(a, true)).join("") : `<div class="widget" style="grid-column:1/-1;">No current U.S. news is available. The feed checks once a day.</div>`;
}
function renderMetroChips() {
  const chips = document.getElementById("metroChips");
  chips.innerHTML = METROS.map(m => `<button class="chip ${state.metro === m ? "active" : ""}" data-metro="${m}">${m}</button>`).join("");
  chips.querySelectorAll("button").forEach(btn => btn.onclick = () => { state.metro = state.metro === btn.dataset.metro ? "" : btn.dataset.metro; saveState(); renderAll(); });
}
function renderSidebar() {
  const topRead = [...state.articles].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  document.getElementById("mostReadList").innerHTML = topRead.map((a, i) => `<div class="most-read-item" data-open="${escapeHTML(a.id)}"><span class="rank">${i + 1}</span><div><div style="font-weight:700;line-height:1.3;">${escapeHTML(a.title)}</div><div style="font-size:11px;color:var(--muted);">${escapeHTML(a.category)}</div></div></div>`).join("");
}
function bindCardEvents() {
  document.querySelectorAll("[data-open]").forEach(el => el.onclick = () => openReader(el.dataset.open));
  document.querySelectorAll("[data-save]").forEach(btn => btn.onclick = (e) => {
    e.stopPropagation();
    const id = btn.dataset.save;
    state.saved = state.saved.includes(id) ? state.saved.filter(x => x !== id) : [...state.saved, id];
    saveState(); renderAll(); showToast("Reading list updated");
  });
}
function openReader(id) {
  const a = state.articles.find(x => x.id === id) || state.articles[0];
  if (!a) return;
  readerArticleId = a.id; readerMode = "standard";
  document.getElementById("readerKicker").innerHTML = `<span>${a.category} &bull; ${a.edition}</span>`;
  document.getElementById("readerTitle").textContent = a.title;
  const sourceUrl = /^https:\/\//i.test(a.sourceUrl || "") ? a.sourceUrl : "";
  document.getElementById("readerMeta").innerHTML = `By ${escapeHTML(a.author)} • ${a.readMin || 4} min read${sourceUrl ? ` • <a href="${escapeHTML(sourceUrl)}" target="_blank" rel="noopener noreferrer">Read original at ${escapeHTML(a.source)}</a>` : ""}`;
  const readerImg = document.getElementById("readerImg");
  readerImg.hidden = !a.image;
  readerImg.src = a.image || "";
  renderReaderBody(a);
  const related = state.articles.filter(x => x.id !== a.id && x.category === a.category).slice(0, 2);
  document.getElementById("readerRelated").innerHTML = related.length ? `<div style="font-size:12px;font-weight:800;margin-bottom:8px;">MORE IN ${escapeHTML(a.category.toUpperCase())}</div>` + related.map(r => `<div class="wire-item" data-open="${escapeHTML(r.id)}"><div class="wire-head">${escapeHTML(r.title)}</div></div>`).join("") : "";
  document.querySelectorAll("#readerRelated [data-open]").forEach(el => el.onclick = () => openReader(el.dataset.open));
  document.getElementById("readerOverlay").classList.add("open");
}
function renderReaderBody(a) {
  const el = document.getElementById("readerBody");
  el.style.fontSize = readerFontPx + "px";
  el.innerHTML = readerMode === "eli5"
    ? `<p><strong>ELI5 Brief:</strong> ${escapeHTML(a.summary)}</p>`
    : readerMode === "policy"
      ? `<p><strong>Policy &amp; Market Note:</strong> ${escapeHTML(a.summary)}</p><p>${escapeHTML(a.body)}</p>`
      : `<p>${escapeHTML(a.summary)}</p><p>${escapeHTML(a.body)}</p>`;
  ["modeEli5", "modeStandard", "modePolicy"].forEach(id => document.getElementById(id).classList.toggle("saved", id === "mode" + readerMode[0].toUpperCase() + readerMode.slice(1)));
}
function renderAll() {
  document.body.classList.toggle("dark", state.dark);
  document.getElementById("darkToggleBtn").classList.toggle("active", state.dark);
  document.getElementById("savedCount").textContent = state.saved.length;
  document.getElementById("savedToggleBtn").classList.toggle("active", state.savedOnly);
  document.getElementById("sortSelect").value = state.sort;
  document.getElementById("searchInput").value = state.search;
  renderEditions(); renderTabs(); renderBreaking();
  const list = filteredArticles();
  renderHeroAndWire(list); renderAmericanBrief(); renderDispatches(list); renderMetroChips(); renderSidebar(); bindCardEvents();
}

document.getElementById("darkToggleBtn").onclick = () => { state.dark = !state.dark; saveState(); renderAll(); };
document.getElementById("savedToggleBtn").onclick = () => { state.savedOnly = !state.savedOnly; renderAll(); };
document.getElementById("sortSelect").onchange = (e) => { state.sort = e.target.value; saveState(); renderAll(); };
document.getElementById("resetFiltersBtn").onclick = () => { state.category = "Top Stories"; state.search = ""; state.metro = ""; state.savedOnly = false; saveState(); renderAll(); };
document.getElementById("searchForm").onsubmit = (e) => { e.preventDefault(); state.search = document.getElementById("searchInput").value; saveState(); renderAll(); };
document.getElementById("closeReaderBtn").onclick = () => document.getElementById("readerOverlay").classList.remove("open");
document.getElementById("modeEli5").onclick = () => { readerMode = "eli5"; openReader(readerArticleId); };
document.getElementById("modeStandard").onclick = () => { readerMode = "standard"; openReader(readerArticleId); };
document.getElementById("modePolicy").onclick = () => { readerMode = "policy"; openReader(readerArticleId); };
document.getElementById("fontSmaller").onclick = () => { readerFontPx = Math.max(13, readerFontPx - 1); document.getElementById("readerBody").style.fontSize = readerFontPx + "px"; };
document.getElementById("fontLarger").onclick = () => { readerFontPx = Math.min(22, readerFontPx + 1); document.getElementById("readerBody").style.fontSize = readerFontPx + "px"; };
document.getElementById("copyLinkBtn").onclick = () => { navigator.clipboard?.writeText(location.href).catch(() => {}); showToast("Story link copied"); };

const openStudio = () => document.getElementById("studioOverlay").classList.add("open");
document.getElementById("openStudioBtn").onclick = openStudio;
document.getElementById("footerStudioBtn").onclick = openStudio;
document.getElementById("closeStudioBtn").onclick = () => document.getElementById("studioOverlay").classList.remove("open");
document.getElementById("studioAiPolish").onclick = () => {
  const t = document.getElementById("studioTitle");
  if (t.value.trim()) t.value = t.value.trim().replace(/\.$/, "") + " — What It Means for U.S. Markets";
  showToast("Headline polished");
};
document.getElementById("studioForm").onsubmit = (e) => {
  e.preventDefault();
  showToast("Only the U.S. news feed can publish stories");
};

const openAi = () => document.getElementById("aiDrawer").classList.add("open");
document.getElementById("openAiBtn").onclick = openAi;
document.getElementById("footerAiBtn").onclick = openAi;
document.getElementById("closeAiBtn").onclick = () => document.getElementById("aiDrawer").classList.remove("open");
function pushAiReply(question) {
  const box = document.getElementById("aiMessages");
  box.innerHTML += `<div style="align-self:flex-end;background:var(--accent);color:#fff;padding:8px 12px;border-radius:10px;font-size:13px;max-width:85%;">${escapeHTML(question)}</div>`;
  const q = question.toLowerCase();
  let matches = state.articles.filter(article =>
    `${article.title} ${article.summary}`.toLowerCase().includes(q)
  );
  if (!matches.length && /top|today|news|brief/i.test(q)) matches = state.articles.slice(0, 3);
  const reply = matches.length
    ? matches.slice(0, 3).map(article => {
      const sourceUrl = /^https:\/\//i.test(article.sourceUrl || "") ? article.sourceUrl : "";
      return `<strong>${escapeHTML(article.title)}</strong><br>${escapeHTML(article.summary)}${sourceUrl ? `<br><a href="${escapeHTML(sourceUrl)}" target="_blank" rel="noopener noreferrer">Source: ${escapeHTML(article.source)}</a>` : ""}`;
    }).join("<hr>")
    : "I couldn't find that in the current U.S. news feed.";
  box.innerHTML += `<div style="align-self:flex-start;background:var(--surface-2);border:1px solid var(--line);padding:9px 12px;border-radius:10px;font-size:13px;max-width:88%;">${reply}</div>`;
  box.scrollTop = box.scrollHeight;
}
document.querySelectorAll(".ai-preset").forEach(b => b.onclick = () => { openAi(); pushAiReply(b.dataset.q); });
document.getElementById("aiForm").onsubmit = (e) => { e.preventDefault(); const inp = document.getElementById("aiInput"); if (!inp.value.trim()) return; pushAiReply(inp.value.trim()); inp.value = ""; };
document.getElementById("footerResetBtn").onclick = () => { localStorage.removeItem(STORAGE_KEY); state = loadState(); loadArticlesFromDatabase(); renderAll(); showToast("Reading preferences reset"); };
window.addEventListener("keydown", (e) => { if (e.key === "Escape") { document.getElementById("readerOverlay").classList.remove("open"); document.getElementById("studioOverlay").classList.remove("open"); document.getElementById("aiDrawer").classList.remove("open"); } });

async function loadArticlesFromDatabase() {
  try {
    const response = await fetch("/api/articles");
    if (!response.ok) throw new Error(`News API returned ${response.status}`);
    const articles = await response.json();
    if (!Array.isArray(articles)) throw new Error("News API returned an invalid response");
    state.articles = articles.filter(article => article.country === "US" && article.sourceUrl);
    saveState();
    renderAll();
  } catch (error) {
    console.error("Could not load U.S. news:", error);
    showToast("U.S. news is temporarily unavailable");
  }
}

updateClocks(); setInterval(updateClocks, 30000); setInterval(renderBreaking, 15000); renderAll(); loadArticlesFromDatabase();
