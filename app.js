import { GITHUB_USER, LANGUAGE_COLORS, STARRED_REPOS } from "./data.js";

const STORAGE_CACHE_KEY = "badal6362_starred_cache_v1";

const state = {
  user: { ...GITHUB_USER },
  repos: [...STARRED_REPOS],
  domain: "All",
  language: "All",
  search: "",
  sort: "recent",
  view: "list",
  activeRepo: null,
  activeTab: "architecture",
  repoTreeCache: new Map(),
};

const els = {
  repoList: document.getElementById("repo-list"),
  repoTableWrap: document.getElementById("repo-table-wrap"),
  repoTableBody: document.getElementById("repo-table-body"),
  emptyState: document.getElementById("empty-state"),
  resultsLive: document.getElementById("results-live"),
  searchInput: document.getElementById("repo-search"),
  sortSelect: document.getElementById("repo-sort"),
  domainFilters: document.getElementById("domain-filters"),
  languageFilters: document.getElementById("language-filters"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  syncBtn: document.getElementById("sync-github-btn"),
  syncStatus: document.getElementById("sync-status"),
  themeToggleBtns: document.querySelectorAll(".theme-toggle-btn"),
  heroLangBar: document.getElementById("hero-lang-bar"),
  heroLangLegend: document.getElementById("hero-lang-legend"),
  totalKbLabel: document.getElementById("total-kb-label"),
  statStarred: document.getElementById("stat-starred"),
  statPublic: document.getElementById("stat-public"),
  statLanguages: document.getElementById("stat-languages"),
  navStarredCount: document.getElementById("nav-starred-count"),
  copyEmailBtn: document.getElementById("copy-email-btn"),
  viewButtons: document.querySelectorAll(".view-btn"),
  dialog: document.getElementById("repo-dialog"),
  dialogDomain: document.getElementById("dialog-domain"),
  dialogTitle: document.getElementById("dialog-title"),
  dialogSlug: document.getElementById("dialog-slug"),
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
  tabButtons: document.querySelectorAll(".tab-btn"),
  tabArch: document.getElementById("tab-architecture"),
  tabFiles: document.getElementById("tab-files"),
  filesStatus: document.getElementById("files-status"),
  dialogFileTree: document.getElementById("dialog-file-tree"),
  cmdDialog: document.getElementById("cmd-dialog"),
  openCmdBtn: document.getElementById("open-cmd-btn"),
  mobileCmdBtn: document.getElementById("mobile-cmd-btn"),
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

function renderTelemetry() {
  const breakdown = computeLanguageTotals(state.repos);
  renderLangBar(els.heroLangBar, els.heroLangLegend, breakdown);
  const totalBytes = state.repos.reduce((sum, r) => sum + getRepoBytes(r), 0);
  els.totalKbLabel.textContent = formatCodeSize(totalBytes);
  els.statStarred.textContent = String(state.repos.length);
  els.statPublic.textContent = String(state.user.public_repos ?? 15);
  els.navStarredCount.textContent = String(state.repos.length);
  const primaryLanguages = new Set(state.repos.map((r) => r.language).filter(Boolean));
  els.statLanguages.textContent = String(primaryLanguages.size);
}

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
    if (btn.dataset.domain === "All") {
      btn.textContent = `All (${state.repos.length})`;
    }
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

function renderRepos() {
  const visible = getFilteredRepos();
  els.resultsLive.textContent = `Showing ${visible.length} of ${state.repos.length} projects`;

  if (visible.length === 0) {
    els.repoList.hidden = true;
    els.repoTableWrap.hidden = true;
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;
  els.repoList.hidden = state.view !== "list";
  els.repoTableWrap.hidden = state.view !== "table";

  els.repoList.innerHTML = visible
    .map((repo) => {
      const langColor = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      const sizeLabel = formatCodeSize(getRepoBytes(repo));
      const tagsHtml = (repo.stack || [])
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("");

      return `
        <article class="repo-item">
          <div class="repo-item-head">
            <h3 class="repo-item-title">
              <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer">
                ${escapeHtml(repo.name)}
              </a>
            </h3>
            <div class="repo-item-meta">
              <span class="repo-lang">
                <span class="lang-dot" style="background-color: ${langColor};" aria-hidden="true"></span>
                <span>${escapeHtml(repo.language || "Multi-stack")}</span>
              </span>
              <span>${escapeHtml(sizeLabel)}</span>
              <span>${escapeHtml(formatDate(repo.updated_at))}</span>
              <span class="star-inline" aria-label="${repo.stars} stars">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                  <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/>
                </svg>
                ${repo.stars}
              </span>
            </div>
          </div>

          <p class="repo-item-desc">${escapeHtml(repo.summary)}</p>

          <div class="repo-item-foot">
            <ul class="repo-tags" aria-label="Technologies">${tagsHtml}</ul>
            <div class="repo-actions">
              <button type="button" class="link-action inspect-btn" data-repo-name="${escapeHtml(repo.name)}">
                Inspect Architecture →
              </button>
              <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="link-muted">
                GitHub ↗
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  els.repoTableBody.innerHTML = visible
    .map((repo) => {
      const langColor = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      const sizeLabel = formatCodeSize(getRepoBytes(repo));
      return `
        <tr>
          <td>
            <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="table-title">
              ${escapeHtml(repo.name)}
            </a>
            <span class="table-sub">${escapeHtml(repo.tagline)}</span>
          </td>
          <td>${escapeHtml(repo.domain)}</td>
          <td>
            <span class="repo-lang">
              <span class="lang-dot" style="background-color: ${langColor};" aria-hidden="true"></span>
              <span>${escapeHtml(repo.language || "Multi")}</span>
            </span>
          </td>
          <td>${escapeHtml(sizeLabel)}</td>
          <td>${escapeHtml(formatDate(repo.updated_at))}</td>
          <td>
            <button type="button" class="link-action inspect-btn" data-repo-name="${escapeHtml(repo.name)}">Inspect</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

/* ---------- Modal Inspector + Live GitHub File Tree ---------- */
function switchInspectorTab(tabName) {
  state.activeTab = tabName;
  els.tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  els.tabArch.hidden = tabName !== "architecture";
  els.tabFiles.hidden = tabName !== "files";

  if (tabName === "files" && state.activeRepo) {
    loadRepoFiles(state.activeRepo);
  }
}

async function loadRepoFiles(repo) {
  if (state.repoTreeCache.has(repo.full_name)) {
    renderFileTree(repo, state.repoTreeCache.get(repo.full_name));
    return;
  }

  els.filesStatus.textContent = `Fetching root directory for ${repo.full_name} from GitHub...`;
  els.dialogFileTree.innerHTML = "";

  try {
    const res = await fetch(`https://api.github.com/repos/${repo.full_name}/contents`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = await res.json();
    const sorted = [...items].sort((a, b) => {
      if (a.type === b.type) return a.name.localeCompare(b.name);
      return a.type === "dir" ? -1 : 1;
    });
    state.repoTreeCache.set(repo.full_name, sorted);
    renderFileTree(repo, sorted);
  } catch (_) {
    els.filesStatus.textContent = "Unable to load live file tree (GitHub API rate limit or offline).";
  }
}

function renderFileTree(repo, items) {
  els.filesStatus.textContent = `${items.length} root entries in ${repo.full_name}`;
  els.dialogFileTree.innerHTML = items
    .map(
      (item) => `
      <li class="file-row">
        <a href="${escapeHtml(item.html_url)}" target="_blank" rel="noopener noreferrer">
          ${escapeHtml(item.type === "dir" ? `${item.name}/` : item.name)}
        </a>
        <span class="file-type">${escapeHtml(item.type === "dir" ? "directory" : formatCodeSize(item.size))}</span>
      </li>
    `
    )
    .join("");
}

function openRepoModal(repoName) {
  const repo = state.repos.find((r) => r.name === repoName);
  if (!repo) return;

  state.activeRepo = repo;
  els.dialogDomain.textContent = repo.domain;
  els.dialogTitle.textContent = repo.name;
  els.dialogSlug.textContent = `${repo.full_name} · ${formatCodeSize(getRepoBytes(repo))} · Updated ${formatDate(repo.updated_at)}`;
  els.dialogSummary.textContent = repo.summary;

  els.dialogPipeline.innerHTML = (repo.pipeline || ["Client", "Service", "Database"])
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join("");

  els.dialogHighlights.innerHTML = (repo.highlights || [])
    .map((point) => `<li>${escapeHtml(point)}</li>`)
    .join("");

  renderLangBar(els.dialogLangBar, els.dialogLangList, computeLanguageTotals([repo]));
  els.dialogCloneCmd.textContent = `git clone ${repo.html_url}.git`;
  els.dialogGithubLink.href = repo.html_url;

  switchInspectorTab("architecture");
  els.dialog.showModal();
}

/* ---------- Command Palette ---------- */
function renderCmdResults(query) {
  const q = query.trim().toLowerCase();
  const repoActions = state.repos.map((r) => ({
    label: r.name,
    sub: `${r.domain} · ${r.language}`,
    action: () => openRepoModal(r.name),
  }));

  const utilityActions = [
    { label: "Copy Email (badalkumar6362@gmail.com)", sub: "Contact", action: copyEmail },
    { label: "Sync Live from GitHub", sub: "GitHub API", action: syncFromGitHub },
    { label: "Toggle Light / Dark Theme", sub: "Theme", action: toggleTheme },
    {
      label: state.view === "list" ? "Switch to Table View" : "Switch to Showcase View",
      sub: "Layout",
      action: () => setView(state.view === "list" ? "table" : "list"),
    },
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
      if (pressedOutside && isOutside(event, dialogEl)) {
        dialogEl.close();
      }
    });
  }

  dialogEl.addEventListener("close", () => {
    dialogEl.returnValue = "";
  });
}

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
    showToast(`Theme set to ${target}`);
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
  renderRepos();
}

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
  els.syncStatus.textContent = "Syncing with GitHub...";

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
    renderLanguageFilters();
    syncDomainButtons();
    renderRepos();

    els.syncStatus.textContent = `Live synced · ${state.repos.length} starred repositories`;
    showToast(`Synced ${state.repos.length} starred repositories`);
  } catch (_) {
    els.syncStatus.textContent = `Verified snapshot · ${state.repos.length} repositories`;
    showToast("GitHub API unavailable — using verified snapshot");
  } finally {
    els.syncBtn.classList.remove("is-spinning");
    els.syncBtn.disabled = false;
  }
}

function bindEvents() {
  let searchTimer = null;
  els.searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = els.searchInput.value;
      renderRepos();
    }, 100);
  });

  els.sortSelect.addEventListener("change", () => {
    state.sort = els.sortSelect.value;
    renderRepos();
  });

  els.viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  els.domainFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-domain]");
    if (!btn) return;
    state.domain = btn.dataset.domain;
    syncDomainButtons();
    renderRepos();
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

  const handleInspect = (event) => {
    const btn = event.target.closest(".inspect-btn");
    if (btn) openRepoModal(btn.dataset.repoName);
  };
  els.repoList.addEventListener("click", handleInspect);
  els.repoTableBody.addEventListener("click", handleInspect);

  els.tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchInspectorTab(btn.dataset.tab));
  });

  els.dialogCloseBtn.addEventListener("click", () => els.dialog.close());
  els.dialogDismissBtn.addEventListener("click", () => els.dialog.close());

  els.copyCloneBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(els.dialogCloneCmd.textContent);
      showToast("Clone command copied");
    } catch (_) {
      showToast("Copy failed");
    }
  });

  els.copyEmailBtn.addEventListener("click", copyEmail);
  els.syncBtn.addEventListener("click", syncFromGitHub);
  els.themeToggleBtns.forEach((btn) => btn.addEventListener("click", toggleTheme));

  els.openCmdBtn.addEventListener("click", openCmdPalette);
  els.mobileCmdBtn.addEventListener("click", openCmdPalette);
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
      !els.dialog.open &&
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
  setupDialogDismissFallback(els.dialog);
  setupDialogDismissFallback(els.cmdDialog);
  renderTelemetry();
  renderLanguageFilters();
  syncDomainButtons();
  renderRepos();
  bindEvents();
}

init();
