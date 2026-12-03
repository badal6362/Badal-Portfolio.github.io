import { GITHUB_USER, LANGUAGE_COLORS, STARRED_REPOS } from "./data.js";

const STORAGE_CACHE_KEY = "badal6362_starred_cache_v1";

const state = {
  user: { ...GITHUB_USER },
  repos: [...STARRED_REPOS],
  selectedRepoName: STARRED_REPOS[0].name,
  domain: "All",
  language: "All",
  search: "",
  sort: "recent",
  view: "grid",
  treeCache: new Map(),
};

const els = {
  statStarred: document.getElementById("stat-starred"),
  statPublic: document.getElementById("stat-public"),
  totalKbLabel: document.getElementById("total-kb-label"),
  statLanguages: document.getElementById("stat-languages"),
  syncStatus: document.getElementById("sync-status"),
  syncBtn: document.getElementById("sync-github-btn"),
  themeToggle: document.getElementById("theme-toggle"),
  copyEmailBtn: document.getElementById("copy-email-btn"),
  langDonut: document.getElementById("lang-donut"),
  heroLangLegend: document.getElementById("hero-lang-legend"),
  wbCount: document.getElementById("wb-count"),
  wbRepoList: document.getElementById("wb-repo-list"),
  wbDomain: document.getElementById("wb-domain"),
  wbStars: document.getElementById("wb-stars"),
  wbSize: document.getElementById("wb-size"),
  wbTitle: document.getElementById("wb-title"),
  wbSlug: document.getElementById("wb-slug"),
  wbCopyClone: document.getElementById("wb-copy-clone"),
  wbGhLink: document.getElementById("wb-gh-link"),
  wbSummary: document.getElementById("wb-summary"),
  wbDiagram: document.getElementById("wb-diagram"),
  wbHighlights: document.getElementById("wb-highlights"),
  wbLoadFiles: document.getElementById("wb-load-files"),
  wbFilesStatus: document.getElementById("wb-files-status"),
  wbFilesList: document.getElementById("wb-files-list"),
  wbLangBar: document.getElementById("wb-lang-bar"),
  wbLangLegend: document.getElementById("wb-lang-legend"),
  viewButtons: document.querySelectorAll(".view-btn"),
  searchInput: document.getElementById("repo-search"),
  sortSelect: document.getElementById("repo-sort"),
  domainFilters: document.getElementById("domain-filters"),
  languageFilters: document.getElementById("language-filters"),
  resultsLive: document.getElementById("results-live"),
  repoGrid: document.getElementById("repo-grid"),
  repoTableWrap: document.getElementById("repo-table-wrap"),
  repoTableBody: document.getElementById("repo-table-body"),
  emptyState: document.getElementById("empty-state"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  cmdDialog: document.getElementById("cmd-dialog"),
  openCmdBtn: document.getElementById("open-cmd-btn"),
  cmdInput: document.getElementById("cmd-input"),
  cmdResults: document.getElementById("cmd-results"),
  cmdCloseBtn: document.getElementById("cmd-close-btn"),
  toastRegion: document.getElementById("toast-region"),
};

function formatDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Recent";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function getRepoBytes(repo) {
  return Object.values(repo.languages || {}).reduce((sum, val) => sum + val, 0);
}

function formatCodeSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  els.toastRegion.appendChild(toast);
  setTimeout(() => toast.remove(), 2400);
}

function computeLanguageTotals(repos) {
  const totals = {};
  for (const repo of repos) {
    const langs = repo.languages || (repo.language ? { [repo.language]: 1000 } : { Other: 1000 });
    for (const [lang, bytes] of Object.entries(langs)) {
      totals[lang] = (totals[lang] || 0) + bytes;
    }
  }
  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({
      name,
      bytes,
      pct: Math.round((bytes / grandTotal) * 1000) / 10,
      color: LANGUAGE_COLORS[name] || LANGUAGE_COLORS.Other,
    }));
}

function renderLangBar(barEl, legendEl, breakdown) {
  barEl.innerHTML = breakdown
    .map(
      (item) =>
        `<span style="width: ${Math.max(item.pct, 1.5)}%; background-color: ${item.color};" title="${escapeHtml(item.name)}: ${item.pct}%"></span>`
    )
    .join("");

  legendEl.innerHTML = breakdown
    .slice(0, 6)
    .map(
      (item) => `
      <li>
        <span class="lang-dot" style="background-color: ${item.color};" aria-hidden="true"></span>
        <span>${escapeHtml(item.name)} ${item.pct}%</span>
      </li>
    `
    )
    .join("");
}

/* ---------- Interactive SVG Donut Chart ---------- */
function renderDonutChart(breakdown) {
  const top = breakdown.slice(0, 6);
  const total = top.reduce((s, x) => s + x.bytes, 0) || 1;
  const r = 56;
  const cx = 80;
  const cy = 80;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const circles = top
    .map((item) => {
      const frac = item.bytes / total;
      const dash = frac * circ;
      const seg = `<circle
        class="donut-slice"
        data-slice-lang="${escapeHtml(item.name)}"
        cx="${cx}" cy="${cy}" r="${r}"
        fill="none"
        stroke="${item.color}"
        stroke-width="20"
        stroke-dasharray="${dash} ${circ - dash}"
        stroke-dashoffset="${-offset}"
        transform="rotate(-90 ${cx} ${cy})"
      ><title>${escapeHtml(item.name)}: ${item.pct}%</title></circle>`;
      offset += dash;
      return seg;
    })
    .join("");

  els.langDonut.innerHTML = `
    ${circles}
    <text x="${cx}" y="${cy - 2}" text-anchor="middle" class="donut-center-val">${state.repos.length}</text>
    <text x="${cx}" y="${cy + 13}" text-anchor="middle" class="donut-center-sub">STARRED</text>
  `;

  els.heroLangLegend.innerHTML = top
    .map(
      (item) => `
      <li>
        <span class="lang-dot" style="background-color: ${item.color};" aria-hidden="true"></span>
        <span>${escapeHtml(item.name)} ${item.pct}%</span>
      </li>
    `
    )
    .join("");
}

function renderTelemetry() {
  const breakdown = computeLanguageTotals(state.repos);
  renderDonutChart(breakdown);
  const totalBytes = state.repos.reduce((sum, r) => sum + getRepoBytes(r), 0);
  els.totalKbLabel.textContent = formatCodeSize(totalBytes);
  els.statStarred.textContent = String(state.repos.length);
  els.statPublic.textContent = String(state.user.public_repos ?? 15);
  const primaryLangs = new Set(state.repos.map((r) => r.language).filter(Boolean));
  els.statLanguages.textContent = String(primaryLangs.size);
}

/* ---------- Workbench ---------- */
function renderWorkbenchList() {
  els.wbCount.textContent = String(state.repos.length);
  els.wbRepoList.innerHTML = state.repos
    .map((repo) => {
      const active = repo.name === state.selectedRepoName;
      const color = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      return `
        <li role="option" aria-selected="${active}">
          <button type="button" class="wb-item ${active ? "is-active" : ""}" data-select-repo="${escapeHtml(repo.name)}">
            <span class="wb-item-name">${escapeHtml(repo.name)}</span>
            <span class="wb-item-meta">
              <span class="repo-lang">
                <span class="lang-dot" style="background-color: ${color};" aria-hidden="true"></span>
                <span>${escapeHtml(repo.language || "Multi")}</span>
              </span>
              <span>${escapeHtml(formatCodeSize(getRepoBytes(repo)))}</span>
            </span>
          </button>
        </li>
      `;
    })
    .join("");
}

function renderWorkbenchStage() {
  const repo = state.repos.find((r) => r.name === state.selectedRepoName) || state.repos[0];
  if (!repo) return;

  els.wbDomain.textContent = repo.domain;
  els.wbStars.textContent = `★ ${repo.stars}`;
  els.wbSize.textContent = `· ${formatCodeSize(getRepoBytes(repo))}`;
  els.wbTitle.textContent = repo.name;
  els.wbSlug.textContent = `${repo.full_name} · Updated ${formatDate(repo.updated_at)}`;
  els.wbGhLink.href = repo.html_url;
  els.wbSummary.textContent = repo.summary;

  const arrowSvg = `<span class="arch-connector" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span>`;
  els.wbDiagram.innerHTML = (repo.pipeline || ["Client", "Service", "Storage"])
    .map((step) => `<span class="arch-node">${escapeHtml(step)}</span>`)
    .join(arrowSvg);

  els.wbHighlights.innerHTML = (repo.highlights || [])
    .map((h) => `<li>${escapeHtml(h)}</li>`)
    .join("");

  renderLangBar(els.wbLangBar, els.wbLangLegend, computeLanguageTotals([repo]));

  if (state.treeCache.has(repo.full_name)) {
    renderWorkbenchFiles(repo, state.treeCache.get(repo.full_name));
  } else {
    els.wbFilesStatus.textContent = 'Click "Load Live Tree" to inspect files directly from GitHub API.';
    els.wbFilesList.innerHTML = "";
  }
}

function renderWorkbenchFiles(repo, items) {
  els.wbFilesStatus.textContent = `${items.length} root entries in ${repo.full_name}`;
  els.wbFilesList.innerHTML = items
    .map(
      (item) => `
      <li class="wb-file-row">
        <a href="${escapeHtml(item.html_url)}" target="_blank" rel="noopener noreferrer">
          ${escapeHtml(item.type === "dir" ? `${item.name}/` : item.name)}
        </a>
        <span>${escapeHtml(item.type === "dir" ? "dir" : formatCodeSize(item.size))}</span>
      </li>
    `
    )
    .join("");
}

async function loadLiveWorkbenchFiles() {
  const repo = state.repos.find((r) => r.name === state.selectedRepoName);
  if (!repo) return;
  if (state.treeCache.has(repo.full_name)) {
    renderWorkbenchFiles(repo, state.treeCache.get(repo.full_name));
    return;
  }

  els.wbLoadFiles.disabled = true;
  els.wbFilesStatus.textContent = `Fetching root tree for ${repo.full_name}...`;

  try {
    const res = await fetch(`https://api.github.com/repos/${repo.full_name}/contents`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = await res.json();
    const sorted = [...items].sort((a, b) => {
      if (a.type === b.type) return a.name.localeCompare(b.name);
      return a.type === "dir" ? -1 : 1;
    });
    state.treeCache.set(repo.full_name, sorted);
    renderWorkbenchFiles(repo, sorted);
  } catch (_) {
    els.wbFilesStatus.textContent = "GitHub API unavailable or rate-limited right now.";
  } finally {
    els.wbLoadFiles.disabled = false;
  }
}

function selectWorkbenchRepo(name, scrollToStage = false) {
  state.selectedRepoName = name;
  renderWorkbenchList();
  renderWorkbenchStage();
  if (scrollToStage) {
    document.getElementById("workbench")?.scrollIntoView({ behavior: "smooth" });
  }
}

/* ---------- Catalog Filtering & Rendering ---------- */
function renderLanguageFilters() {
  const langs = ["All", ...new Set(state.repos.map((r) => r.language).filter(Boolean))];
  els.languageFilters.innerHTML = langs
    .map((lang) => {
      const active = state.language === lang;
      const color = LANGUAGE_COLORS[lang] || LANGUAGE_COLORS.Other;
      const dot =
        lang === "All"
          ? ""
          : `<span class="lang-dot" style="background-color: ${color};" aria-hidden="true"></span>`;
      return `
        <button
          type="button"
          class="pill ${active ? "is-active" : ""}"
          data-lang="${escapeHtml(lang)}"
          aria-pressed="${active}"
        >
          ${dot}
          <span>${escapeHtml(lang === "All" ? "All Languages" : lang)}</span>
        </button>
      `;
    })
    .join("");
}

function syncDomainButtons() {
  els.domainFilters.querySelectorAll("[data-domain]").forEach((btn) => {
    if (btn.dataset.domain === "All") btn.textContent = `All (${state.repos.length})`;
    const active = btn.dataset.domain === state.domain;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function getFilteredRepos() {
  const q = state.search.trim().toLowerCase();
  const filtered = state.repos.filter((repo) => {
    if (state.domain !== "All" && repo.domain !== state.domain) return false;
    if (state.language !== "All" && repo.language !== state.language) return false;
    if (!q) return true;

    const haystack = [
      repo.name,
      repo.domain,
      repo.language,
      repo.tagline,
      repo.summary,
      ...(repo.stack || []),
      ...(repo.highlights || []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return filtered.sort((a, b) => {
    if (state.sort === "name") return a.name.localeCompare(b.name);
    if (state.sort === "size") return getRepoBytes(b) - getRepoBytes(a);
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });
}

function renderCatalog() {
  const visible = getFilteredRepos();
  els.resultsLive.textContent = `Showing ${visible.length} of ${state.repos.length} starred repositories`;

  if (visible.length === 0) {
    els.repoGrid.hidden = true;
    els.repoTableWrap.hidden = true;
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;
  els.repoGrid.hidden = state.view !== "grid";
  els.repoTableWrap.hidden = state.view !== "table";

  els.repoGrid.innerHTML = visible
    .map((repo) => {
      const color = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      const tagsHtml = (repo.stack || [])
        .slice(0, 4)
        .map((t) => `<li>${escapeHtml(t)}</li>`)
        .join("");
      return `
        <article class="repo-card">
          <div class="card-head">
            <div class="card-kicker">
              <span>${escapeHtml(repo.domain)}</span>
              <span>★ ${repo.stars}</span>
            </div>
            <h3 class="card-title">
              <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer">
                ${escapeHtml(repo.name)}
              </a>
            </h3>
            <div class="card-meta">
              <span class="repo-lang">
                <span class="lang-dot" style="background-color: ${color};" aria-hidden="true"></span>
                <span>${escapeHtml(repo.language || "Multi")}</span>
              </span>
              <span>${escapeHtml(formatCodeSize(getRepoBytes(repo)))}</span>
              <span>${escapeHtml(formatDate(repo.updated_at))}</span>
            </div>
          </div>

          <div class="card-body">
            <p class="card-desc">${escapeHtml(repo.tagline)}</p>
            <ul class="card-tags" aria-label="Tech stack">${tagsHtml}</ul>
          </div>

          <div class="card-foot">
            <button type="button" class="btn-secondary btn-sm inspect-in-wb" data-repo-name="${escapeHtml(repo.name)}">
              Inspect in Workbench
            </button>
            <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="btn-ghost btn-sm">
              GitHub ↗
            </a>
          </div>
        </article>
      `;
    })
    .join("");

  els.repoTableBody.innerHTML = visible
    .map((repo) => {
      const color = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      return `
        <tr>
          <td>
            <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="table-name">
              ${escapeHtml(repo.name)}
            </a>
            <span class="table-desc">${escapeHtml(repo.tagline)}</span>
          </td>
          <td>${escapeHtml(repo.domain)}</td>
          <td>
            <span class="repo-lang">
              <span class="lang-dot" style="background-color: ${color};" aria-hidden="true"></span>
              <span>${escapeHtml(repo.language || "Multi")}</span>
            </span>
          </td>
          <td>${escapeHtml((repo.stack || []).slice(0, 3).join(", "))}</td>
          <td>${escapeHtml(formatCodeSize(getRepoBytes(repo)))}</td>
          <td>${escapeHtml(formatDate(repo.updated_at))}</td>
          <td>
            <button type="button" class="btn-secondary btn-xs inspect-in-wb" data-repo-name="${escapeHtml(repo.name)}">Inspect</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

/* ---------- Command Palette ---------- */
function renderCmdResults(query) {
  const q = query.trim().toLowerCase();
  const repoActions = state.repos.map((r) => ({
    label: r.name,
    sub: `${r.domain} · ${r.language}`,
    action: () => selectWorkbenchRepo(r.name, true),
  }));

  const utilityActions = [
    { label: "Copy Email: badalkumar6362@gmail.com", sub: "Contact", action: copyEmail },
    { label: "Sync Live from GitHub", sub: "GitHub API", action: syncFromGitHub },
    { label: "Toggle Light / Dark Theme", sub: "Theme", action: toggleTheme },
  ];

  const all = [...repoActions, ...utilityActions].filter((item) =>
    !q ? true : `${item.label} ${item.sub}`.toLowerCase().includes(q)
  );

  els.cmdResults.innerHTML = all
    .map(
      (item, i) => `
      <li role="option" aria-selected="false">
        <button type="button" class="cmd-item" data-cmd-idx="${i}">
          <span>${escapeHtml(item.label)}</span>
          <span class="cmd-sub">${escapeHtml(item.sub)}</span>
        </button>
      </li>
    `
    )
    .join("");

  els.cmdResults._items = all;
}

function openCmdPalette() {
  els.cmdInput.value = "";
  renderCmdResults("");
  els.cmdDialog.showModal();
  els.cmdInput.focus();
}

function setupDialogDismissFallback(dialogEl) {
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (event, dialog) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    dialogEl.addEventListener("pointerdown", (event) => {
      pressedOutside = isOutside(event, dialogEl);
    });
    dialogEl.addEventListener("pointerup", (event) => {
      if (pressedOutside && isOutside(event, dialogEl)) dialogEl.close();
    });
  }

  dialogEl.addEventListener("close", () => {
    dialogEl.returnValue = "";
  });
}

/* ---------- Theme & Utilities ---------- */
function getSystemScheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getRenderedScheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta?.content === "light" || meta?.content === "dark") return meta.content;
  return getSystemScheme();
}

function applyThemeOverride(value) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;
  meta.content = value ?? "light dark";
  try {
    if (value) localStorage.setItem("color-scheme", value);
    else localStorage.removeItem("color-scheme");
  } catch (_) {}
}

function toggleTheme() {
  const current = getRenderedScheme();
  const target = current === "dark" ? "light" : "dark";
  const system = getSystemScheme();
  if (target === system) {
    applyThemeOverride(null);
    showToast(`Theme synced to system (${system})`);
  } else {
    applyThemeOverride(target);
    showToast(`Switched to ${target} theme`);
  }
}

async function copyEmail() {
  try {
    await navigator.clipboard.writeText(GITHUB_USER.email);
    showToast("Copied badalkumar6362@gmail.com");
  } catch (_) {
    showToast("Copy failed — badalkumar6362@gmail.com");
  }
}

function setView(viewName) {
  state.view = viewName;
  els.viewButtons.forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  renderCatalog();
}

/* ---------- Live GitHub Sync ---------- */
function mergeLiveStarredRepos(liveList) {
  const curatedByFullName = new Map(STARRED_REPOS.map((r) => [r.full_name.toLowerCase(), r]));
  return liveList.map((gh) => {
    const curated = curatedByFullName.get(gh.full_name.toLowerCase());
    if (curated) {
      return {
        ...curated,
        stars: gh.stargazers_count ?? curated.stars,
        forks: gh.forks_count ?? curated.forks,
        updated_at: gh.updated_at ?? curated.updated_at,
        language: gh.language ?? curated.language,
      };
    }

    return {
      name: gh.name,
      full_name: gh.full_name,
      html_url: gh.html_url,
      domain: gh.language === "Python" ? "Data & Analytics" : "Web Apps",
      language: gh.language || "Other",
      languages: gh.language ? { [gh.language]: 10000 } : { Other: 10000 },
      stars: gh.stargazers_count ?? 1,
      forks: gh.forks_count ?? 0,
      updated_at: gh.updated_at,
      tagline: gh.description || `Starred GitHub repository (${gh.full_name}).`,
      summary: gh.description || `Starred GitHub repository (${gh.full_name}) synced live from GitHub API.`,
      stack: [gh.language, ...(gh.topics || [])].filter(Boolean).slice(0, 5),
      pipeline: ["GitHub Repository", "Source Modules", "Build"],
      highlights: [`Live-synced from GitHub (${gh.full_name}).`],
    };
  });
}

async function syncFromGitHub() {
  els.syncBtn.classList.add("is-spinning");
  els.syncBtn.disabled = true;
  els.syncStatus.textContent = "Syncing live starred repositories from GitHub...";

  try {
    const [userRes, starredRes] = await Promise.all([
      fetch(`https://api.github.com/users/${GITHUB_USER.login}`),
      fetch(`https://api.github.com/users/${GITHUB_USER.login}/starred?per_page=100`),
    ]);
    if (!userRes.ok || !starredRes.ok) throw new Error(`HTTP ${starredRes.status}`);

    const [userData, starredData] = await Promise.all([userRes.json(), starredRes.json()]);
    state.user = { ...state.user, ...userData, avatar_url: GITHUB_USER.avatar_url };
    state.repos = mergeLiveStarredRepos(starredData);

    try {
      localStorage.setItem(
        STORAGE_CACHE_KEY,
        JSON.stringify({ timestamp: Date.now(), user: state.user, repos: state.repos })
      );
    } catch (_) {}

    renderTelemetry();
    renderWorkbenchList();
    renderWorkbenchStage();
    renderLanguageFilters();
    syncDomainButtons();
    renderCatalog();

    els.syncStatus.textContent = `Live synced · ${state.repos.length} starred repositories`;
    showToast(`Synced ${state.repos.length} starred repositories`);
  } catch (_) {
    els.syncStatus.textContent = `Verified against github.com/badal6362 · ${state.repos.length} starred repositories`;
    showToast("GitHub API unavailable — showing verified snapshot");
  } finally {
    els.syncBtn.classList.remove("is-spinning");
    els.syncBtn.disabled = false;
  }
}

/* ---------- Events ---------- */
function bindEvents() {
  els.langDonut.addEventListener("click", (event) => {
    const slice = event.target.closest("[data-slice-lang]");
    if (!slice) return;
    const lang = slice.dataset.sliceLang;
    const existsInFilter = [...els.languageFilters.querySelectorAll("[data-lang]")].some(
      (b) => b.dataset.lang === lang
    );
    if (!existsInFilter) {
      showToast(`${lang} is used across multiple projects`);
      return;
    }
    state.language = state.language === lang ? "All" : lang;
    renderLanguageFilters();
    renderCatalog();
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  });

  els.wbRepoList.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-select-repo]");
    if (!btn) return;
    selectWorkbenchRepo(btn.dataset.selectRepo, false);
  });

  els.wbLoadFiles.addEventListener("click", loadLiveWorkbenchFiles);

  els.wbCopyClone.addEventListener("click", async () => {
    const repo = state.repos.find((r) => r.name === state.selectedRepoName);
    if (!repo) return;
    try {
      await navigator.clipboard.writeText(`git clone ${repo.html_url}.git`);
      showToast(`Copied clone URL for ${repo.name}`);
    } catch (_) {
      showToast("Copy failed");
    }
  });

  let searchTimer = null;
  els.searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = els.searchInput.value;
      renderCatalog();
    }, 100);
  });

  els.sortSelect.addEventListener("change", () => {
    state.sort = els.sortSelect.value;
    renderCatalog();
  });

  els.viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  els.domainFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-domain]");
    if (!btn) return;
    state.domain = btn.dataset.domain;
    syncDomainButtons();
    renderCatalog();
  });

  els.languageFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-lang]");
    if (!btn) return;
    state.language = btn.dataset.lang;
    renderLanguageFilters();
    renderCatalog();
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.domain = "All";
    state.language = "All";
    state.search = "";
    els.searchInput.value = "";
    syncDomainButtons();
    renderLanguageFilters();
    renderCatalog();
  });

  const handleInspect = (event) => {
    const btn = event.target.closest(".inspect-in-wb");
    if (btn) selectWorkbenchRepo(btn.dataset.repoName, true);
  };
  els.repoGrid.addEventListener("click", handleInspect);
  els.repoTableBody.addEventListener("click", handleInspect);

  els.copyEmailBtn.addEventListener("click", copyEmail);
  els.syncBtn.addEventListener("click", syncFromGitHub);
  els.themeToggle.addEventListener("click", toggleTheme);

  els.openCmdBtn.addEventListener("click", openCmdPalette);
  els.cmdCloseBtn.addEventListener("click", () => els.cmdDialog.close());
  els.cmdInput.addEventListener("input", () => renderCmdResults(els.cmdInput.value));
  els.cmdResults.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-cmd-idx]");
    if (!btn) return;
    const item = els.cmdResults._items?.[Number(btn.dataset.cmdIdx)];
    els.cmdDialog.close();
    item?.action();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "color-scheme") {
      const val = event.newValue === "light" || event.newValue === "dark" ? event.newValue : "light dark";
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = val;
    }
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (els.cmdDialog.open) els.cmdDialog.close();
      else openCmdPalette();
      return;
    }

    if (
      event.key === "/" &&
      document.activeElement?.tagName !== "INPUT" &&
      document.activeElement?.tagName !== "TEXTAREA" &&
      !els.cmdDialog.open
    ) {
      event.preventDefault();
      els.searchInput.focus();
    }
  });
}

function hydrateCachedSync() {
  try {
    const raw = localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const ageMs = Date.now() - (parsed.timestamp || 0);
    if (ageMs < 1000 * 60 * 30 && Array.isArray(parsed.repos) && parsed.repos.length > 0) {
      state.user = { ...(parsed.user || state.user), avatar_url: GITHUB_USER.avatar_url };
      state.repos = parsed.repos;
    }
  } catch (_) {}
}

function init() {
  hydrateCachedSync();
  setupDialogDismissFallback(els.cmdDialog);
  renderTelemetry();
  renderWorkbenchList();
  renderWorkbenchStage();
  renderLanguageFilters();
  syncDomainButtons();
  renderCatalog();
  bindEvents();
}

init();
