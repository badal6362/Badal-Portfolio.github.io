import { GITHUB_USER, LANGUAGE_COLORS, STARRED_REPOS } from "./data.js";

const STORAGE_CACHE_KEY = "badal6362_starred_cache_v1";

const state = {
  user: { ...GITHUB_USER },
  repos: [...STARRED_REPOS],
  domain: "All",
  language: "All",
  search: "",
  sort: "recent",
  activeRepo: null,
};

const els = {
  repoGrid: document.getElementById("repo-grid"),
  emptyState: document.getElementById("empty-state"),
  resultsLive: document.getElementById("results-live"),
  searchInput: document.getElementById("repo-search"),
  sortSelect: document.getElementById("repo-sort"),
  domainFilters: document.getElementById("domain-filters"),
  languageFilters: document.getElementById("language-filters"),
  pillarsGrid: document.getElementById("pillars-grid"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  syncBtn: document.getElementById("sync-github-btn"),
  syncStatus: document.getElementById("sync-status"),
  themeToggle: document.getElementById("theme-toggle"),
  heroLangBar: document.getElementById("hero-lang-bar"),
  heroLangLegend: document.getElementById("hero-lang-legend"),
  statStarred: document.getElementById("stat-starred"),
  statPublic: document.getElementById("stat-public"),
  statLanguages: document.getElementById("stat-languages"),
  dialog: document.getElementById("repo-dialog"),
  dialogTitle: document.getElementById("dialog-title"),
  dialogSlug: document.getElementById("dialog-slug"),
  dialogBadges: document.getElementById("dialog-badges"),
  dialogSummary: document.getElementById("dialog-summary"),
  dialogPipeline: document.getElementById("dialog-pipeline"),
  dialogHighlights: document.getElementById("dialog-highlights"),
  dialogLangBar: document.getElementById("dialog-lang-bar"),
  dialogLangList: document.getElementById("dialog-lang-list"),
  dialogCloneCmd: document.getElementById("dialog-clone-cmd"),
  dialogGithubLink: document.getElementById("dialog-github-link"),
  dialogCloseBtn: document.getElementById("dialog-close-btn"),
  dialogDismissBtn: document.getElementById("dialog-dismiss-btn"),
  copyCloneBtn: document.getElementById("copy-clone-btn"),
  copyEmailBtn: document.getElementById("copy-email-btn"),
  toastRegion: document.getElementById("toast-region"),
};

function formatRelativeDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getRepoBytes(repo) {
  return Object.values(repo.languages || {}).reduce((sum, val) => sum + val, 0);
}

function formatCodeSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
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
  setTimeout(() => {
    toast.remove();
  }, 2600);
}

/* ---------- Language Aggregations ---------- */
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

function renderTelemetry() {
  const breakdown = computeLanguageTotals(state.repos);
  renderLangBar(els.heroLangBar, els.heroLangLegend, breakdown);
  els.statStarred.textContent = String(state.repos.length);
  els.statPublic.textContent = String(state.user.public_repos ?? 15);

  const primaryLanguages = new Set(state.repos.map((r) => r.language).filter(Boolean));
  els.statLanguages.textContent = String(primaryLanguages.size);
}

/* ---------- Filters ---------- */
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
          class="filter-chip ${active ? "is-active" : ""}"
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
  const domainButtons = els.domainFilters.querySelectorAll("[data-domain]");
  domainButtons.forEach((btn) => {
    const isAll = btn.dataset.domain === "All";
    if (isAll) {
      btn.textContent = `All (${state.repos.length})`;
    }
    const active = btn.dataset.domain === state.domain;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  const pillarCards = els.pillarsGrid.querySelectorAll("[data-domain-filter]");
  pillarCards.forEach((card) => {
    const domain = card.dataset.domainFilter;
    card.classList.toggle("is-selected", domain === state.domain);
    const count = state.repos.filter((r) => r.domain === domain).length;
    const countEl = card.querySelector("[data-count-for]");
    if (countEl) {
      countEl.textContent = `${count} ${count === 1 ? "repo" : "repos"}`;
    }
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

/* ---------- Card Rendering ---------- */
function renderRepos() {
  const visible = getFilteredRepos();
  els.resultsLive.textContent = `Showing ${visible.length} of ${state.repos.length} starred repositories`;

  if (visible.length === 0) {
    els.repoGrid.innerHTML = "";
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;

  els.repoGrid.innerHTML = visible
    .map((repo, index) => {
      const langColor = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      const accent = repo.accent || "cyan";
      const sizeLabel = formatCodeSize(getRepoBytes(repo));
      const stackHtml = (repo.stack || [])
        .slice(0, 4)
        .map((item) => `<li class="stack-pill">${escapeHtml(item)}</li>`)
        .join("");
      const miniFlow = (repo.pipeline || [])
        .slice(0, 3)
        .map((step) => `<span>${escapeHtml(step)}</span>`)
        .join('<span class="pipe-arrow" aria-hidden="true">→</span>');

      return `
        <article class="repo-card" data-accent="${escapeHtml(accent)}" style="animation-delay: ${Math.min(index * 45, 320)}ms;">
          <div class="card-banner">
            <span class="domain-tag">${escapeHtml(repo.domain)}</span>
            <span class="star-badge" aria-label="${repo.stars} GitHub stars">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/>
              </svg>
              <span>Starred (${repo.stars})</span>
            </span>
          </div>

          <header>
            <h3 class="repo-title">
              <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer">
                ${escapeHtml(repo.name)}
              </a>
            </h3>
            <div class="repo-meta-line">
              <span class="repo-lang">
                <span class="lang-dot" style="background-color: ${langColor};" aria-hidden="true"></span>
                <span>${escapeHtml(repo.language || "Multi-stack")}</span>
              </span>
              <span>Updated ${escapeHtml(formatRelativeDate(repo.updated_at))}</span>
              <span class="repo-size">${escapeHtml(sizeLabel)}</span>
            </div>
          </header>

          <div class="repo-body">
            <p class="repo-tagline">${escapeHtml(repo.tagline)}</p>
            ${miniFlow ? `<div class="mini-pipeline" aria-label="Architecture flow">${miniFlow}</div>` : ""}
            <ul class="stack-list" aria-label="Technologies used">${stackHtml}</ul>
          </div>

          <footer>
            <button
              type="button"
              class="btn btn-secondary btn-sm inspect-btn"
              data-repo-name="${escapeHtml(repo.name)}"
            >
              Inspect Architecture
            </button>
            <a
              href="${escapeHtml(repo.html_url)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-ghost btn-sm"
              aria-label="Open ${escapeHtml(repo.name)} on GitHub"
            >
              <span>GitHub</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7 17 17 7"/><path d="M7 7h10v10"/>
              </svg>
            </a>
          </footer>
        </article>
      `;
    })
    .join("");
}

/* ---------- Modal Deep-Dive ---------- */
function openRepoModal(repoName) {
  const repo = state.repos.find((r) => r.name === repoName);
  if (!repo) return;

  state.activeRepo = repo;
  els.dialogTitle.textContent = repo.name;
  els.dialogSlug.textContent = `${repo.full_name} · Updated ${formatRelativeDate(repo.updated_at)}`;
  els.dialogSummary.textContent = repo.summary;

  els.dialogBadges.innerHTML = `
    <span class="domain-tag">${escapeHtml(repo.domain)}</span>
    <span class="star-badge">★ ${repo.stars} Star</span>
  `;

  els.dialogPipeline.innerHTML = (repo.pipeline || ["Client", "Service Layer", "Data Store"])
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join("");

  els.dialogHighlights.innerHTML = (repo.highlights || [])
    .map((point) => `<li>${escapeHtml(point)}</li>`)
    .join("");

  const langBreakdown = computeLanguageTotals([repo]);
  renderLangBar(els.dialogLangBar, els.dialogLangList, langBreakdown);

  els.dialogCloneCmd.textContent = `git clone ${repo.html_url}.git`;
  els.dialogGithubLink.href = repo.html_url;

  els.dialog.showModal();
}

/* Fallback light-dismiss for browsers without <dialog closedby="any"> */
function setupDialogDismissFallback() {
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
    els.dialog.addEventListener("pointerdown", (event) => {
      pressedOutside = isOutside(event, els.dialog);
    });
    els.dialog.addEventListener("pointerup", (event) => {
      if (pressedOutside && isOutside(event, els.dialog)) {
        els.dialog.close();
      }
    });
  }

  els.dialog.addEventListener("close", () => {
    els.dialog.returnValue = "";
  });
}

/* ---------- Theme Toggle (System / Light / Dark) ---------- */
function getSystemScheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getRenderedScheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta?.content === "light" || meta?.content === "dark") {
    return meta.content;
  }
  return getSystemScheme();
}

function applyThemeOverride(value) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;
  meta.content = value ?? "light dark";
  try {
    if (value) {
      localStorage.setItem("color-scheme", value);
    } else {
      localStorage.removeItem("color-scheme");
    }
  } catch (_) {
    // Ignore storage restriction errors.
  }
}

function initThemeToggle() {
  els.themeToggle.addEventListener("click", () => {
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
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "color-scheme") {
      const val = event.newValue === "light" || event.newValue === "dark" ? event.newValue : "light dark";
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = val;
    }
  });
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
      tagline: gh.description || `Starred GitHub repository by ${gh.owner?.login || "badal6362"}.`,
      summary:
        gh.description ||
        `Starred GitHub repository (${gh.full_name}) synced live from GitHub API.`,
      stack: [gh.language, ...(gh.topics || [])].filter(Boolean).slice(0, 5),
      pipeline: ["GitHub Repository", "Source Modules", "Production Build"],
      highlights: [
        `Live-synced from GitHub (${gh.full_name}).`,
        `Primary language: ${gh.language || "Multi-language"}.`,
        `Stars: ${gh.stargazers_count ?? 1} · Forks: ${gh.forks_count ?? 0}.`,
      ],
    };
  });
}

async function syncFromGitHub() {
  els.syncBtn.classList.add("is-spinning");
  els.syncBtn.disabled = true;
  els.syncStatus.textContent = "Syncing live starred repositories from GitHub API...";

  try {
    const [userRes, starredRes] = await Promise.all([
      fetch(`https://api.github.com/users/${GITHUB_USER.login}`),
      fetch(`https://api.github.com/users/${GITHUB_USER.login}/starred?per_page=100`),
    ]);

    if (!userRes.ok || !starredRes.ok) {
      throw new Error(`GitHub API returned ${starredRes.status}`);
    }

    const [userData, starredData] = await Promise.all([userRes.json(), starredRes.json()]);
    state.user = { ...state.user, ...userData };
    state.repos = mergeLiveStarredRepos(starredData);

    try {
      localStorage.setItem(
        STORAGE_CACHE_KEY,
        JSON.stringify({ timestamp: Date.now(), user: state.user, repos: state.repos })
      );
    } catch (_) {
      // Ignore cache write errors.
    }

    renderTelemetry();
    renderLanguageFilters();
    syncDomainButtons();
    renderRepos();

    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    els.syncStatus.textContent = `Live synced ${state.repos.length} starred repos from GitHub at ${nowTime}.`;
    showToast(`Synced ${state.repos.length} starred repositories`);
  } catch (err) {
    els.syncStatus.textContent = `Using verified snapshot (${state.repos.length} starred repos · GitHub API unavailable).`;
    showToast("GitHub rate limit or offline — showing verified snapshot");
  } finally {
    els.syncBtn.classList.remove("is-spinning");
    els.syncBtn.disabled = false;
  }
}

/* ---------- Events ---------- */
function bindEvents() {
  let searchTimer = null;
  els.searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = els.searchInput.value;
      renderRepos();
    }, 120);
  });

  els.sortSelect.addEventListener("change", () => {
    state.sort = els.sortSelect.value;
    renderRepos();
  });

  els.domainFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-domain]");
    if (!btn) return;
    state.domain = btn.dataset.domain;
    syncDomainButtons();
    renderRepos();
  });

  els.pillarsGrid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-domain-filter]");
    if (!card) return;
    const chosen = card.dataset.domainFilter;
    state.domain = state.domain === chosen ? "All" : chosen;
    syncDomainButtons();
    renderRepos();
    document.getElementById("showcase")?.scrollIntoView({ behavior: "smooth" });
  });

  els.languageFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-lang]");
    if (!btn) return;
    state.language = btn.dataset.lang;
    renderLanguageFilters();
    renderRepos();
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.domain = "All";
    state.language = "All";
    state.search = "";
    els.searchInput.value = "";
    syncDomainButtons();
    renderLanguageFilters();
    renderRepos();
  });

  els.repoGrid.addEventListener("click", (event) => {
    const inspectBtn = event.target.closest(".inspect-btn");
    if (!inspectBtn) return;
    openRepoModal(inspectBtn.dataset.repoName);
  });

  els.repoGrid.addEventListener("pointermove", (event) => {
    const card = event.target.closest(".repo-card");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    card.style.setProperty("--my", `${event.clientY - rect.top}px`);
  });

  els.copyEmailBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(GITHUB_USER.email);
      showToast("Email copied: badalkumar6362@gmail.com");
    } catch (_) {
      showToast("Copy failed — badalkumar6362@gmail.com");
    }
  });

  els.dialogCloseBtn.addEventListener("click", () => els.dialog.close());
  els.dialogDismissBtn.addEventListener("click", () => els.dialog.close());

  els.copyCloneBtn.addEventListener("click", async () => {
    const cmd = els.dialogCloneCmd.textContent;
    try {
      await navigator.clipboard.writeText(cmd);
      showToast("Clone command copied to clipboard");
    } catch (_) {
      showToast("Copy failed — select and copy manually");
    }
  });

  els.syncBtn.addEventListener("click", syncFromGitHub);

  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      document.activeElement?.tagName !== "INPUT" &&
      document.activeElement?.tagName !== "TEXTAREA" &&
      !els.dialog.open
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
      state.user = parsed.user || state.user;
      state.repos = parsed.repos;
    }
  } catch (_) {
    // Ignore malformed cache.
  }
}

function init() {
  hydrateCachedSync();
  initThemeToggle();
  setupDialogDismissFallback();
  renderTelemetry();
  renderLanguageFilters();
  syncDomainButtons();
  renderRepos();
  bindEvents();
}

init();
