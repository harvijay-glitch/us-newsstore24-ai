
const CATEGORIES = ["Top Stories", "U.S. News", "Politics", "Business", "Tech", "Sports", "Hollywood", "Entertainment"];
const EDITIONS = ["National", "East Coast", "West Coast", "Heartland"];
const METROS = ["New York", "Washington, D.C.", "Los Angeles", "Chicago", "Austin", "Boston", "Seattle", "Miami"];

const BREAKING = [
  { id: "us-1", text: "Senate committee advances bipartisan AI compute transparency bill ahead of year-end recess." },
  { id: "hol-1", text: "Box Office: Major Burbank studio slate crosses $410M holiday weekend as theaters rebound." },
  { id: "bus-1", text: "Treasury yields ease after cooler U.S. durable goods print; S&P 500 holds above 6,040." }
];

const DEFAULT_ARTICLES = [
  {
    id: "us-1", title: "Washington Moves on Grid Modernization as AI Data Centers Reshape Power Demand",
    category: "U.S. News", edition: "National", author: "Claire Henderson", readMin: 5, views: 48200, featured: true,
    image: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1200&q=80",
    summary: "Federal regulators and regional utilities are racing to permit high-voltage corridors across the Midwest and Mid-Atlantic.",
    body: "Utility executives from Ohio to Virginia warn that interconnection queues now stretch past five years. Regulators proposed fast-track transmission rules designed to pair nuclear uprates with grid-scale storage while protecting residential ratepayers."
  },
  {
    id: "pol-1", title: "Capitol Hill Negotiators Weigh Fiscal Guardrails and Semiconductor Tax Credits",
    category: "Politics", edition: "East Coast", author: "Marcus Bell", readMin: 4, views: 39100, featured: false,
    image: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1200&q=80",
    summary: "Key Senate and House chairs are trading concessions on domestic manufacturing incentives and permitting timelines.",
    body: "Lawmakers remain divided over offset mechanisms, though both parties express cautious interest in expanding workforce training grants tied to American fabrication plants."
  },
  {
    id: "bus-1", title: "Wall Street Eyes Margin Discipline as U.S. Retailers Close Holiday Quarter",
    category: "Business", edition: "National", author: "Hannah Kim", readMin: 4, views: 34600, featured: false,
    image: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80",
    summary: "Inventory controls and loyalty-app conversions are separating winners from discount-heavy rivals.",
    body: "Analysts note that promotional intensity stayed targeted this season, helping operating margins hold steady across apparel and home goods."
  },
  {
    id: "tech-1", title: "Silicon Valley Shifts From Raw Model Scale to Edge Inference and Reliability",
    category: "Tech", edition: "West Coast", author: "Devon Patel", readMin: 6, views: 52900, featured: false,
    image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
    summary: "Enterprise CIOs are demanding verifiable citations, lower latency, and predictable unit economics.",
    body: "Hardware teams in Santa Clara and Austin are shipping quantized silicon tailored for on-device workflows across healthcare and logistics."
  },
  {
    id: "spo-1", title: "NFL Playoff Picture Tightens as Cold-Weather Divisions Clash in Final Stretch",
    category: "Sports", edition: "Heartland", author: "Jordan Brooks", readMin: 3, views: 29400, featured: false,
    image: "https://images.unsplash.com/photo-1566577739112-5180d4bf9390?auto=format&fit=crop&w=1200&q=80",
    summary: "Seedings and home-field advantage remain up for grabs across both conferences.",
    body: "Coaches are leaning on turnover differential and special-teams field position as December winds sweep through northern stadiums."
  },
  {
    id: "hol-1", title: "Hollywood Studios Bet on Theatrical Event Windows and AI-Assisted VFX Pipelines",
    category: "Hollywood", edition: "West Coast", author: "Nina Alvarez", readMin: 5, views: 44100, featured: false,
    image: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80",
    summary: "Burbank and Culver City lots are retooling post-production budgets while protecting guild-approved creative credits.",
    body: "Studio chiefs say crowd-pleasing sci-fi and prestige dramas still command premium PLF screens when marketing launches early."
  },
  {
    id: "hol-2", title: "Awards Season Race Heats Up as Indie Distributors Expand Nationwide",
    category: "Hollywood", edition: "National", author: "Owen Gallagher", readMin: 4, views: 27800, featured: false,
    image: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1200&q=80",
    summary: "Guild screeners and festival momentum are reshaping Best Picture and ensemble odds.",
    body: "Mid-budget character studies are finding second-weekend legs in New York, Los Angeles, and Chicago art houses."
  },
  {
    id: "hol-3", title: "Soundstage Demand Rebounds in Atlanta and New Mexico as Tax Rebates Stabilize",
    category: "Hollywood", edition: "National", author: "Rachel Cho", readMin: 4, views: 22300, featured: false,
    image: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1200&q=80",
    summary: "Production crews report steadier call sheets heading into spring television pickups.",
    body: "Location managers credit streamlined permitting and multi-season renewals for lifting crew utilization."
  },
  {
    id: "ent-1", title: "Streaming Bundles Reshape Living-Room Economics as Ad Tiers Gain Share",
    category: "Entertainment", edition: "National", author: "Samir Shah", readMin: 5, views: 36700, featured: false,
    image: "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=1200&q=80",
    summary: "Consumers are consolidating subscriptions into sports-plus-drama packs to curb churn.",
    body: "Media buyers say live cultural broadcasts and creator-led formats now anchor upfront ad commitments."
  },
  {
    id: "ent-2", title: "Broadway Ticket Demand Hits Multi-Year High on Star-Driven Revivals",
    category: "Entertainment", edition: "East Coast", author: "Tessa Morales", readMin: 4, views: 25100, featured: false,
    image: "https://images.unsplash.com/photo-1507924538820-ede94a04019d?auto=format&fit=crop&w=1200&q=80",
    summary: "Times Square box offices are posting strong advance sales for winter and spring runs.",
    body: "Producers highlight younger theatergoers discovering musicals through short-form cast clips and cast albums."
  },
  {
    id: "ent-3", title: "U.S. Arena Tours Pivot to Residency Models to Cut Freight and Fuel Costs",
    category: "Entertainment", edition: "National", author: "Liam O'Connor", readMin: 3, views: 21400, featured: false,
    image: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80",
    summary: "Multi-night runs in Las Vegas, New York, and Nashville are lowering production wear.",
    body: "Promoters say fans favor predictable travel hubs over marathon routing across secondary markets."
  }
];

const DEEP_DIVES = [
  { id: "tech-1", tag: "COMPUTE & POWER", title: "Inside the 5-Year Queue to Plug American AI Clusters Into the Grid", meta: "6 min read • San Francisco & D.C." },
  { id: "hol-1", tag: "STUDIO ECONOMICS", title: "How Theatrical Windows Survived Streaming's Great Reset", meta: "5 min read • Burbank Desk" },
  { id: "ent-1", tag: "MEDIA BUNDLES", title: "The Unbundling-to-Rebundling Cycle of U.S. Television", meta: "5 min read • New York Bureau" }
];

const OPINIONS = [
  { author: "Arthur Pendelton", role: "Chief Economics Columnist", quote: "Productivity gains only stick when grid and permitting bottlenecks stop trailing software." },
  { author: "Maya Lin-Torres", role: "Culture & Media Critic", quote: "Audiences still show up in droves when a story feels unmistakably alive." },
  { author: "Grant Whitaker", role: "Washington Bureau", quote: "Bipartisan coalitions rarely form on press releases; they form on infrastructure math." }
];

const MARKETS = [
  { name: "S&P 500", val: "6,042.18", chg: "+0.68%", up: true },
  { name: "NASDAQ", val: "19,814.50", chg: "+1.12%", up: true },
  { name: "DOW", val: "43,912.04", chg: "+0.34%", up: true },
  { name: "10-YR", val: "4.38%", chg: "-0.04%", up: false },
  { name: "WTI Crude", val: "$71.40", chg: "-0.52%", up: false }
];

const WEATHER = [
  { city: "New York", temp: "38°F", icon: "❄️", aqi: "AQI 31 (Good)" },
  { city: "Washington", temp: "42°F", icon: "⛅", aqi: "AQI 28 (Good)" },
  { city: "Chicago", temp: "29°F", icon: "🌬️", aqi: "AQI 36 (Good)" },
  { city: "Los Angeles", temp: "66°F", icon: "☀️", aqi: "AQI 44 (Good)" }
];

const STORAGE_KEY = "usns24_state_v1";
let state = loadState();
let readerArticleId = null;
let readerMode = "standard";
let readerFontPx = 16;
let weatherMode = "temp";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        articles: Array.isArray(parsed.articles) && parsed.articles.length ? parsed.articles : DEFAULT_ARTICLES,
        category: parsed.category || "Top Stories",
        edition: parsed.edition || "National",
        search: parsed.search || "",
        sort: parsed.sort || "latest",
        metro: parsed.metro || "",
        saved: Array.isArray(parsed.saved) ? parsed.saved : [],
        dark: Boolean(parsed.dark),
        savedOnly: false,
        pollVote: parsed.pollVote || null
      };
    }
  } catch (_) {}
  return {
    articles: [...DEFAULT_ARTICLES],
    category: "Top Stories", edition: "National", search: "", sort: "latest",
    metro: "", saved: [], dark: false, savedOnly: false, pollVote: null
  };
}

function saveState() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {} }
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
  const item = BREAKING[Math.floor(Date.now() / 15000) % BREAKING.length] || BREAKING[0];
  const btn = document.getElementById("breakingBtn");
  btn.textContent = item.text; btn.onclick = () => openReader(item.id);
}
function renderAmericanBrief() {
  const briefDate = document.getElementById("briefDate");
  briefDate.textContent = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  }).format(new Date()) + " • essential reads";

  const priorities = ["us-1", "bus-1", "tech-1"];
  const briefs = priorities.map(id => state.articles.find(a => a.id === id)).filter(Boolean);
  document.getElementById("americanBriefGrid").innerHTML = briefs.map((article, index) => `
    <div class="brief-item" data-open="${article.id}">
      <div class="brief-number">${String(index + 1).padStart(2, "0")}</div>
      <div>
        <div class="brief-category">${article.category}</div>
        <h3 class="brief-title">${article.title}</h3>
      </div>
    </div>`).join("");
}
function cardHTML(a, compact = false) {
  const isSaved = state.saved.includes(a.id);
  return `
    <article class="card ${compact ? "compact" : ""}">
      <img class="card-media" src="${a.image}" alt="${a.title}" loading="lazy" />
      <div class="card-body">
        <div class="kicker"><span>${a.category} &bull; ${a.edition}</span><span class="read-time">${a.readMin || 4} min read</span></div>
        <h3 class="${compact ? "headline-md" : "headline-lg"}" data-open="${a.id}">${a.title}</h3>
        <p class="summary">${a.summary}</p>
        <div class="card-footer"><span>By ${a.author}</span><button class="mini-btn ${isSaved ? "saved" : ""}" data-save="${a.id}">${isSaved ? "Saved" : "Save"}</button></div>
      </div>
    </article>`;
}
function renderHeroAndWire(list) {
  const pool = list.length ? list : state.articles;
  const lead = pool.find(a => a.featured) || pool[0];
  document.getElementById("leadHero").innerHTML = cardHTML(lead, false);
  document.getElementById("secondaryHero").innerHTML = pool.filter(a => a.id !== lead.id).slice(0, 2).map(a => cardHTML(a, true)).join("");
  document.getElementById("liveWireList").innerHTML = state.articles.slice(0, 7).map((a, i) => `
    <div class="wire-item" data-open="${a.id}">
      <div class="wire-meta">${String(14 - i).padStart(2, "0")}:${(i * 9 + 12) % 60 < 10 ? "0" : ""}${(i * 9 + 12) % 60} EST &bull; ${a.category}</div>
      <div class="wire-head">${a.title}</div>
    </div>`).join("");
}
function renderDispatches(list) {
  const grid = document.getElementById("dispatchesGrid");
  document.getElementById("feedHeading").textContent = state.savedOnly ? "Saved Reading List" : state.category === "Top Stories" ? "Latest American Dispatches" : `${state.category} Dispatches`;
  document.getElementById("resetFiltersBtn").style.display = (state.savedOnly || state.category !== "Top Stories" || state.search.trim() || state.metro) ? "inline-block" : "none";
  grid.innerHTML = list.length ? list.map(a => cardHTML(a, true)).join("") : `<div class="widget" style="grid-column:1/-1;">No stories match your filter.</div>`;
}
function renderDeepDives() {
  document.getElementById("deepDivesGrid").innerHTML = DEEP_DIVES.map(d => `
    <div class="dive-card" data-open="${d.id}">
      <span style="font-size:10px;font-weight:800;letter-spacing:0.08em;color:#f87171;">${d.tag}</span>
      <h3 style="margin:0;font-family:'Playfair Display',Georgia,serif;font-size:19px;line-height:1.25;">${d.title}</h3>
      <span style="font-size:12px;color:#94a3b8;margin-top:auto;">${d.meta}</span>
    </div>`).join("");
}
function renderMetroAndOpinion() {
  const chips = document.getElementById("metroChips");
  chips.innerHTML = METROS.map(m => `<button class="chip ${state.metro === m ? "active" : ""}" data-metro="${m}">${m}</button>`).join("");
  chips.querySelectorAll("button").forEach(btn => btn.onclick = () => { state.metro = state.metro === btn.dataset.metro ? "" : btn.dataset.metro; saveState(); renderAll(); });
  document.getElementById("opinionGrid").innerHTML = OPINIONS.map(o => `<div class="opinion-card"><p class="opinion-quote">“${o.quote}”</p><div style="font-size:12px;font-weight:700;">${o.author}</div><div style="font-size:11px;color:var(--muted);">${o.role}</div></div>`).join("");
  const opts = [{ id: "hold", label: "Hold rates steady", pct: state.pollVote === "hold" ? 64 : 61 }, { id: "cut", label: "Cut 25 bps early", pct: state.pollVote === "cut" ? 29 : 27 }, { id: "hike", label: "Resume hikes", pct: state.pollVote === "hike" ? 14 : 12 }];
  const pollWrap = document.getElementById("pollOptions");
  pollWrap.innerHTML = opts.map(o => `<button class="poll-opt ${state.pollVote === o.id ? "voted" : ""}" data-vote="${o.id}"><span>${o.label}</span><span>${o.pct}%</span></button>`).join("");
  pollWrap.querySelectorAll("button").forEach(btn => btn.onclick = () => { state.pollVote = btn.dataset.vote; saveState(); renderMetroAndOpinion(); showToast("Vote recorded"); });
}
function renderSidebar() {
  document.getElementById("marketsList").innerHTML = MARKETS.map(m => `<div class="market-row"><strong>${m.name}</strong><span>${m.val} <span class="${m.up ? "pos" : "neg"}">${m.chg}</span></span></div>`).join("");
  document.getElementById("weatherGrid").innerHTML = WEATHER.map(w => `<div class="weather-cell"><div style="display:flex;justify-content:space-between;"><span>${w.city}</span><span>${w.icon}</span></div><div class="weather-temp">${weatherMode === "temp" ? w.temp : w.aqi}</div></div>`).join("");
  const topRead = [...state.articles].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  document.getElementById("mostReadList").innerHTML = topRead.map((a, i) => `<div class="most-read-item" data-open="${a.id}"><span class="rank">${i + 1}</span><div><div style="font-weight:700;line-height:1.3;">${a.title}</div><div style="font-size:11px;color:var(--muted);">${a.category}</div></div></div>`).join("");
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
  document.getElementById("readerMeta").textContent = `By ${a.author} • ${a.readMin || 4} min read`;
  document.getElementById("readerImg").src = a.image;
  renderReaderBody(a);
  const related = state.articles.filter(x => x.id !== a.id && x.category === a.category).slice(0, 2);
  document.getElementById("readerRelated").innerHTML = related.length ? `<div style="font-size:12px;font-weight:800;margin-bottom:8px;">MORE IN ${a.category.toUpperCase()}</div>` + related.map(r => `<div class="wire-item" data-open="${r.id}"><div class="wire-head">${r.title}</div></div>`).join("") : "";
  document.querySelectorAll("#readerRelated [data-open]").forEach(el => el.onclick = () => openReader(el.dataset.open));
  document.getElementById("readerOverlay").classList.add("open");
}
function renderReaderBody(a) {
  const el = document.getElementById("readerBody");
  el.style.fontSize = readerFontPx + "px";
  el.innerHTML = readerMode === "eli5"
    ? `<p><strong>ELI5 Brief:</strong> ${a.summary} In plain terms, institutions are adjusting how money, power, or screens work.</p>`
    : readerMode === "policy"
      ? `<p><strong>Policy &amp; Market Note:</strong> Stakeholders in ${a.edition} are tracking compliance and capex efficiency.</p><p>${a.body}</p>`
      : `<p>${a.summary}</p><p>${a.body}</p>`;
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
  renderHeroAndWire(list); renderAmericanBrief(); renderDispatches(list); renderDeepDives(); renderMetroAndOpinion(); renderSidebar(); bindCardEvents();
}

document.getElementById("darkToggleBtn").onclick = () => { state.dark = !state.dark; saveState(); renderAll(); };
document.getElementById("savedToggleBtn").onclick = () => { state.savedOnly = !state.savedOnly; renderAll(); };
document.getElementById("sortSelect").onchange = (e) => { state.sort = e.target.value; saveState(); renderAll(); };
document.getElementById("resetFiltersBtn").onclick = () => { state.category = "Top Stories"; state.search = ""; state.metro = ""; state.savedOnly = false; saveState(); renderAll(); };
document.getElementById("searchForm").onsubmit = (e) => { e.preventDefault(); state.search = document.getElementById("searchInput").value; saveState(); renderAll(); };
document.getElementById("weatherModeBtn").onclick = () => { weatherMode = weatherMode === "temp" ? "aqi" : "temp"; document.getElementById("weatherModeBtn").textContent = weatherMode === "temp" ? "AQI View" : "Temp View"; renderSidebar(); };
document.getElementById("newsletterForm").onsubmit = (e) => { e.preventDefault(); e.target.reset(); showToast("Subscribed to Morning U.S. Briefing"); };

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
  const title = document.getElementById("studioTitle").value.trim();
  const category = document.getElementById("studioCat").value;
  const edition = document.getElementById("studioEdition").value;
  const author = document.getElementById("studioAuthor").value.trim() || "NewsStore24 Desk";
  const body = document.getElementById("studioBody").value.trim();
  const featured = document.getElementById("studioFeatured").checked;
  if (featured) state.articles.forEach(a => a.featured = false);
  const customArticle = { id: "custom-" + Date.now(), title, category, edition, author, readMin: 4, views: 1200, featured, image: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80", summary: body.slice(0, 145) + (body.length > 145 ? "..." : ""), body };
  if (featured) state.articles.forEach(a => a.featured = false);
  state.articles.unshift(customArticle);
  saveState(); e.target.reset(); document.getElementById("studioOverlay").classList.remove("open"); renderAll(); showToast("Dispatch published");
  fetch("/api/articles", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(customArticle)
  }).then(response => {
    if (response.ok) showToast("Dispatch published to MongoDB");
  }).catch(() => {});
};

const openAi = () => document.getElementById("aiDrawer").classList.add("open");
document.getElementById("openAiBtn").onclick = openAi;
document.getElementById("footerAiBtn").onclick = openAi;
document.getElementById("closeAiBtn").onclick = () => document.getElementById("aiDrawer").classList.remove("open");
function pushAiReply(question) {
  const box = document.getElementById("aiMessages");
  box.innerHTML += `<div style="align-self:flex-end;background:var(--accent);color:#fff;padding:8px 12px;border-radius:10px;font-size:13px;max-width:85%;">${question}</div>`;
  const q = question.toLowerCase();
  let reply = "Top U.S. focus today: grid modernization for AI compute, steady retail margins, and awards-season momentum in Hollywood.";
  if (q.includes("hollywood") || q.includes("entertainment")) reply = "Hollywood & Entertainment brief: Studios are balancing theatrical windows with AI-assisted VFX pipelines, while streaming bundles and Broadway revivals drive demand.";
  else if (q.includes("market") || q.includes("fed")) reply = "Markets & Fed brief: S&P 500 sits near 6,042; traders are pricing a high probability that the Fed holds rates steady.";
  box.innerHTML += `<div style="align-self:flex-start;background:var(--surface-2);border:1px solid var(--line);padding:9px 12px;border-radius:10px;font-size:13px;max-width:88%;">${reply}</div>`;
  box.scrollTop = box.scrollHeight;
}
document.querySelectorAll(".ai-preset").forEach(b => b.onclick = () => { openAi(); pushAiReply(b.dataset.q); });
document.getElementById("aiForm").onsubmit = (e) => { e.preventDefault(); const inp = document.getElementById("aiInput"); if (!inp.value.trim()) return; pushAiReply(inp.value.trim()); inp.value = ""; };
document.getElementById("footerResetBtn").onclick = () => { localStorage.removeItem(STORAGE_KEY); state = loadState(); renderAll(); showToast("Demo data reset"); };
window.addEventListener("keydown", (e) => { if (e.key === "Escape") { document.getElementById("readerOverlay").classList.remove("open"); document.getElementById("studioOverlay").classList.remove("open"); document.getElementById("aiDrawer").classList.remove("open"); } });

async function loadArticlesFromDatabase() {
  try {
    const response = await fetch("/api/articles");
    if (!response.ok) return;
    const articles = await response.json();
    if (Array.isArray(articles) && articles.length) {
      const savedArticleIds = state.articles.filter(a => a.id.startsWith("custom-"));
      state.articles = [...savedArticleIds, ...articles.filter(a => !savedArticleIds.some(saved => saved.id === a.id))];
      saveState();
      renderAll();
    }
  } catch (_) {}
}

updateClocks(); setInterval(updateClocks, 30000); setInterval(renderBreaking, 15000); renderAll(); loadArticlesFromDatabase();
