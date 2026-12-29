
const CATEGORIES = [
  "Top Stories",
  "U.S. News",
  "Politics",
  "Business",
  "Technology",
  "Sports",
  "Health",
  "Science",
  "Entertainment"
];
const METROS = ["New York", "Washington, D.C.", "Los Angeles", "Chicago", "Austin", "Boston", "Seattle", "Miami"];

const STORAGE_KEY = "usns24_state_v1";
let state = loadState();
let readerArticleId = null;
let readerFontPx = 16;
let lastFocusedElement = null;

function persistPreferences(preferences) {
  const storedPreferences = {
    category: preferences.category,
    edition: preferences.edition,
    search: preferences.search,
    sort: preferences.sort,
    metro: preferences.metro,
    saved: preferences.saved,
    dark: preferences.dark
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedPreferences));
  } catch (error) {
    console.error("Could not save reading preferences:", error);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (cleanupError) {
      console.error("Could not clear saved news from browser storage:", cleanupError);
    }
  }
}

function loadState() {
  const defaultState = {
    articles: [],
    category: "Top Stories",
    edition: "National",
    search: "",
    sort: "latest",
    metro: "",
    saved: [],
    dark: false,
    savedOnly: false,
    pollVote: null
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Saved reading preferences are invalid");
    }

    const loadedState = {
      ...defaultState,
      category: CATEGORIES.includes(parsed.category) ? parsed.category : defaultState.category,
      edition: typeof parsed.edition === "string" ? parsed.edition : defaultState.edition,
      search: typeof parsed.search === "string" ? parsed.search : defaultState.search,
      sort: parsed.sort === "title" ? "title" : "latest",
      metro: typeof parsed.metro === "string" ? parsed.metro : defaultState.metro,
      saved: Array.isArray(parsed.saved) ? parsed.saved.filter(id => typeof id === "string") : [],
      dark: Boolean(parsed.dark)
    };
    persistPreferences(loadedState);
    return loadedState;
  } catch (error) {
    console.error("Could not load reading preferences:", error);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (cleanupError) {
      console.error("Could not clear saved news from browser storage:", cleanupError);
    }
    return defaultState;
  }
}

function saveState() { persistPreferences(state); }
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
  const fmt = (timeZone) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short"
    }).formatToParts(now);
    const zoneIndex = parts.findIndex(part => part.type === "timeZoneName");
    const time = parts.slice(0, zoneIndex).map(part => part.value).join("").trim();
    const zone = parts[zoneIndex]?.value || "";
    return `${zone} ${time}`;
  };
  document.getElementById("clockEst").textContent = fmt("America/New_York");
  document.getElementById("clockCst").textContent = fmt("America/Chicago");
  document.getElementById("clockPst").textContent = fmt("America/Los_Angeles");
  document.getElementById("todayDate").textContent = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
}
function filteredArticles() {
  let list = [...state.articles];
  if (state.savedOnly) list = list.filter(a => state.saved.includes(a.id));
  if (state.category !== "Top Stories") list = list.filter(a => a.category === state.category);
  if (state.metro) {
    const m = state.metro.toLowerCase();
    list = list.filter(a => (a.title + a.summary + a.body + a.edition).toLowerCase().includes(m));
  }
  if (state.search.trim()) {
    const q = state.search.trim().toLowerCase();
    list = list.filter(a => a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q) || a.category.toLowerCase().includes(q));
  }
  if (state.sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
  return list;
}
function renderEditions() {
  const wrap = document.getElementById("editionPills");
  wrap.innerHTML = `<span class="edition-label">${escapeHTML(state.edition)}</span>`;
  document.getElementById("wireEditionLabel").textContent = state.edition;
}
function selectCategory(category) {
  state.category = category;
  state.savedOnly = false;
  document.getElementById("categoryMenuToggle").setAttribute("aria-expanded", "false");
  document.getElementById("categoryTabs").classList.remove("is-open");
  saveState();
  renderAll();
}
function renderTabs() {
  const wrap = document.getElementById("categoryTabs");
  wrap.innerHTML = CATEGORIES.map(cat => {
    const count = cat === "Top Stories" ? state.articles.length : state.articles.filter(a => a.category === cat).length;
    return `<button class="tab-btn ${state.category === cat ? "active" : ""}" data-cat="${escapeHTML(cat)}" aria-pressed="${state.category === cat}">${escapeHTML(cat)}<span class="tab-count">${count}</span></button>`;
  }).join("");
  document.querySelectorAll("[data-cat]").forEach(link => {
    link.onclick = event => {
      if (link.tagName === "A") event.preventDefault();
      selectCategory(link.dataset.cat);
      if (link.closest(".footer-inner")) document.getElementById("top").scrollIntoView({ behavior: "smooth" });
    };
  });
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
  const imageUrl = typeof a.image === "string" && /^https:\/\//i.test(a.image) ? a.image : "";
  const media = imageUrl
    ? `<img class="card-media" src="${escapeHTML(imageUrl)}" alt="${escapeHTML(a.title)}" loading="lazy" onerror="this.onerror=null;this.src='/news-image-placeholder.svg';this.alt='News image unavailable'" />`
    : `<img class="card-media placeholder-media" src="/news-image-placeholder.svg" alt="News image unavailable" loading="lazy" />`;
  return `
    <article class="card ${compact ? "compact" : ""}">
      ${media}
      <div class="card-body">
        <h3 class="${compact ? "headline-md" : "headline-lg"}"><button type="button" class="headline-link" data-open="${escapeHTML(a.id)}">${escapeHTML(a.title)}</button></h3>
      </div>
    </article>`;
}
function renderHeroAndWire(list) {
  const pool = list.length ? list : state.category === "Top Stories" ? state.articles : [];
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
  const emptyMessage = state.savedOnly
    ? "No saved stories yet."
    : state.metro
      ? `No current headlines match ${escapeHTML(state.metro)}.`
      : state.search.trim()
        ? `No headlines match ${escapeHTML(state.search.trim())}.`
        : state.category !== "Top Stories"
          ? `No current ${escapeHTML(state.category)} stories are available. Topic feeds refresh daily.`
          : "No current U.S. news is available. The feed checks once a day.";
  grid.innerHTML = list.length ? list.map(a => cardHTML(a, true)).join("") : `<div class="widget" style="grid-column:1/-1;">${emptyMessage}</div>`;
}
function renderMetroChips() {
  const chips = document.getElementById("metroChips");
  chips.innerHTML = METROS.map(m => `<button class="chip ${state.metro === m ? "active" : ""}" data-metro="${m}">${m}</button>`).join("");
  chips.querySelectorAll("button").forEach(btn => btn.onclick = () => { state.metro = state.metro === btn.dataset.metro ? "" : btn.dataset.metro; saveState(); renderAll(); });
}
function formatWidgetUpdate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
    timeZoneName: "short"
  }).format(date);
}
async function loadWeatherWidget() {
  const grid = document.getElementById("weatherGrid");
  try {
    const response = await fetch("/api/weather");
    if (!response.ok) throw new Error(`Weather API returned ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.locations) || data.locations.length !== 4) {
      throw new Error("Weather API returned an invalid response");
    }
    grid.innerHTML = data.locations.map(location => {
      if (
        typeof location.name !== "string" ||
        !Number.isFinite(location.temperature) ||
        !Number.isFinite(location.feelsLike) ||
        typeof location.condition !== "string"
      ) {
        throw new Error("Weather API returned invalid current conditions");
      }
      return `<div class="weather-cell">
        <div class="weather-city">${escapeHTML(location.name)}</div>
        <div class="weather-temp">${escapeHTML(location.temperature.toFixed(0))}&deg;F</div>
        <div>${escapeHTML(location.condition)}</div>
        <div class="weather-feels">Feels ${escapeHTML(location.feelsLike.toFixed(0))}&deg;</div>
      </div>`;
    }).join("");
    document.getElementById("weatherUpdated").textContent = `Updated ${formatWidgetUpdate(data.fetchedAt)}`;
  } catch (error) {
    console.error("Could not load current weather:", error);
    grid.innerHTML = `<p class="widget-message" role="status">Current weather is temporarily unavailable.</p>`;
    document.getElementById("weatherUpdated").textContent = "";
  }
}
async function loadMarketWidget() {
  const list = document.getElementById("marketList");
  try {
    const response = await fetch("/api/markets");
    if (!response.ok) throw new Error(`Market API returned ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.quotes) || data.quotes.length !== 3) {
      throw new Error("Market API returned an invalid response");
    }
    list.innerHTML = data.quotes.map(quote => {
      if (
        typeof quote.name !== "string" ||
        typeof quote.symbol !== "string" ||
        !Number.isFinite(quote.price) ||
        !Number.isFinite(quote.change) ||
        !Number.isFinite(quote.changePercent)
      ) {
        throw new Error("Market API returned an invalid quote");
      }
      const changeClass = quote.change >= 0 ? "pos" : "neg";
      const changeSign = quote.change > 0 ? "+" : "";
      const quoteUrl = `https://finance.yahoo.com/quote/${encodeURIComponent(quote.symbol)}/`;
      return `<div class="market-row">
        <a class="market-index-name" href="${escapeHTML(quoteUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(quote.name)}</a>
        <div class="market-value">
          <strong>${escapeHTML(quote.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</strong>
          <span class="${changeClass}">${changeSign}${escapeHTML(quote.change.toFixed(2))} (${changeSign}${escapeHTML(quote.changePercent.toFixed(2))}%)</span>
        </div>
      </div>`;
    }).join("");
  } catch (error) {
    console.error("Could not load market data:", error);
    list.innerHTML = `<p class="widget-message" role="status">Market data is temporarily unavailable.</p>`;
  }
}
function bindCardEvents() {
  document.querySelectorAll("[data-open]").forEach(el => {
    el.onclick = () => openReader(el.dataset.open);
    if (el.tagName === "BUTTON" || el.tagName === "A") return;
    el.setAttribute("role", "button");
    el.setAttribute("tabindex", "0");
    el.setAttribute("aria-haspopup", "dialog");
    el.setAttribute("aria-controls", "readerOverlay");
    el.onkeydown = event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openReader(el.dataset.open);
    };
  });
}
function toggleSavedArticle(id) {
  state.saved = state.saved.includes(id) ? state.saved.filter(x => x !== id) : [...state.saved, id];
  saveState();
  renderAll();
  const saveButton = document.getElementById("readerSaveBtn");
  const isSaved = state.saved.includes(id);
  saveButton.textContent = isSaved ? "Saved" : "Save";
  saveButton.classList.toggle("saved", isSaved);
  showToast("Reading list updated");
}
function updateStoryUrl(id) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("story", id);
  else url.searchParams.delete("story");
  window.history.replaceState(null, "", url);
}
function closeReader() {
  document.getElementById("readerOverlay").classList.remove("open");
  readerArticleId = null;
  updateStoryUrl(null);
  document.title = "NewsFoxe — U.S. News and National Headlines";
  if (lastFocusedElement?.isConnected) lastFocusedElement.focus();
  lastFocusedElement = null;
}
function openReader(id, { updateUrl = true } = {}) {
  const a = state.articles.find(x => x.id === id) || state.articles[0];
  if (!a) return;
  const overlay = document.getElementById("readerOverlay");
  if (!overlay.classList.contains("open")) lastFocusedElement = document.activeElement;
  readerArticleId = a.id;
  if (updateUrl) updateStoryUrl(a.id);
  document.title = `${a.title} | NewsFoxe`;
  const saveButton = document.getElementById("readerSaveBtn");
  const isSaved = state.saved.includes(a.id);
  saveButton.textContent = isSaved ? "Saved" : "Save";
  saveButton.classList.toggle("saved", isSaved);
  document.getElementById("readerKicker").textContent = `${a.category} • ${a.edition}`;
  document.getElementById("readerTitle").textContent = a.title;
  const sourceUrl = /^https:\/\//i.test(a.sourceUrl || "") ? a.sourceUrl : "";
  document.getElementById("readerMeta").innerHTML = `By ${escapeHTML(a.author)} • ${a.readMin || 4} min read${sourceUrl ? ` • <a href="${escapeHTML(sourceUrl)}" target="_blank" rel="noopener noreferrer">Read original at ${escapeHTML(a.source)}</a>` : ""}`;
  const readerImg = document.getElementById("readerImg");
  const imageUrl = typeof a.image === "string" && /^https:\/\//i.test(a.image) ? a.image : "";
  readerImg.hidden = !imageUrl;
  readerImg.src = imageUrl;
  readerImg.alt = a.title;
  renderReaderBody(a);
  const related = state.articles.filter(x => x.id !== a.id && x.category === a.category).slice(0, 2);
  document.getElementById("readerRelated").innerHTML = related.length ? `<div style="font-size:12px;font-weight:800;margin-bottom:8px;">MORE IN ${escapeHTML(a.category.toUpperCase())}</div>` + related.map(r => `<div class="wire-item" data-open="${escapeHTML(r.id)}"><div class="wire-head">${escapeHTML(r.title)}</div></div>`).join("") : "";
  document.querySelectorAll("#readerRelated [data-open]").forEach(el => el.onclick = () => openReader(el.dataset.open));
  overlay.classList.add("open");
  if (!overlay.contains(document.activeElement)) document.getElementById("closeReaderBtn").focus();
}
function renderReaderBody(a) {
  const el = document.getElementById("readerBody");
  el.style.fontSize = readerFontPx + "px";
  const summary = String(a.summary || "").trim();
  const body = String(a.body || "").trim();
  const paragraphs = [summary, body && body !== summary ? body : ""].filter(Boolean);
  el.innerHTML = paragraphs.map(paragraph => `<p>${escapeHTML(paragraph)}</p>`).join("");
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
  renderHeroAndWire(list); renderAmericanBrief(); renderDispatches(list); renderMetroChips(); bindCardEvents();
}

document.getElementById("darkToggleBtn").onclick = () => { state.dark = !state.dark; saveState(); renderAll(); };
document.getElementById("savedToggleBtn").onclick = () => { state.savedOnly = !state.savedOnly; renderAll(); };
document.getElementById("categoryMenuToggle").onclick = event => {
  const button = event.currentTarget;
  const isOpen = button.getAttribute("aria-expanded") === "true";
  button.setAttribute("aria-expanded", String(!isOpen));
  document.getElementById("categoryTabs").classList.toggle("is-open", !isOpen);
};
document.getElementById("sortSelect").onchange = (e) => { state.sort = e.target.value; saveState(); renderAll(); };
document.getElementById("resetFiltersBtn").onclick = () => { state.category = "Top Stories"; state.search = ""; state.metro = ""; state.savedOnly = false; saveState(); renderAll(); };
document.getElementById("searchForm").onsubmit = (e) => { e.preventDefault(); state.search = document.getElementById("searchInput").value; saveState(); renderAll(); };
document.getElementById("closeReaderBtn").onclick = closeReader;
document.getElementById("readerSaveBtn").onclick = () => {
  if (readerArticleId) toggleSavedArticle(readerArticleId);
};
document.getElementById("fontSmaller").onclick = () => { readerFontPx = Math.max(13, readerFontPx - 1); document.getElementById("readerBody").style.fontSize = readerFontPx + "px"; };
document.getElementById("fontLarger").onclick = () => { readerFontPx = Math.min(22, readerFontPx + 1); document.getElementById("readerBody").style.fontSize = readerFontPx + "px"; };
document.getElementById("copyLinkBtn").onclick = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast("Story link copied");
  } catch (error) {
    console.error("Could not copy story link:", error);
    showToast("Could not copy story link");
  }
};

const openHeadlineSearch = () => document.getElementById("headlineSearchDrawer").classList.add("open");
document.getElementById("openSearchBtn").onclick = openHeadlineSearch;
document.getElementById("footerSearchBtn").onclick = event => {
  event.preventDefault();
  openHeadlineSearch();
};
document.getElementById("closeSearchBtn").onclick = () => document.getElementById("headlineSearchDrawer").classList.remove("open");
function showHeadlineResults(question) {
  const box = document.getElementById("headlineSearchMessages");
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
document.querySelectorAll(".headline-search-preset").forEach(button => button.onclick = () => {
  openHeadlineSearch();
  showHeadlineResults(button.dataset.q);
});
document.getElementById("headlineSearchForm").onsubmit = event => {
  event.preventDefault();
  const input = document.getElementById("headlineSearchInput");
  if (!input.value.trim()) return;
  showHeadlineResults(input.value.trim());
  input.value = "";
};
document.getElementById("footerResetBtn").onclick = () => { localStorage.removeItem(STORAGE_KEY); state = loadState(); loadArticlesFromDatabase(); renderAll(); showToast("Reading preferences reset"); };
window.addEventListener("keydown", event => {
  const readerOverlay = document.getElementById("readerOverlay");
  if (event.key === "Escape") {
    if (readerOverlay.classList.contains("open")) closeReader();
    document.getElementById("headlineSearchDrawer").classList.remove("open");
  }
  if (event.key !== "Tab" || !readerOverlay.classList.contains("open")) return;
  const focusable = [...readerOverlay.querySelectorAll("button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])")];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

async function loadArticlesFromDatabase() {
  try {
    const response = await fetch("/api/articles");
    if (!response.ok) throw new Error(`News API returned ${response.status}`);
    const articles = await response.json();
    if (!Array.isArray(articles)) throw new Error("News API returned an invalid response");
    state.articles = articles.filter(article => article.country === "US" && article.sourceUrl);
    saveState();
    renderAll();
    const requestedStoryId = new URLSearchParams(window.location.search).get("story");
    if (requestedStoryId) {
      const requestedArticle = state.articles.find(article => article.id === requestedStoryId);
      if (requestedArticle) {
        openReader(requestedArticle.id, { updateUrl: false });
      } else {
        updateStoryUrl(null);
        showToast("That story is no longer available");
      }
    }
  } catch (error) {
    console.error("Could not load U.S. news:", error);
    showToast("U.S. news is temporarily unavailable");
  }
}

updateClocks(); setInterval(updateClocks, 30000); setInterval(renderBreaking, 15000); renderAll(); loadArticlesFromDatabase(); loadWeatherWidget(); loadMarketWidget();
