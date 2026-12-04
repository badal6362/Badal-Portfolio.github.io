import { GITHUB_USER, LANGUAGE_COLORS, STARRED_REPOS } from "./data.js";

const STORAGE_CACHE_KEY = "badal6362_starred_cache_v1";

const state = {
  user: { ...GITHUB_USER },
  repos: [...STARRED_REPOS],
  filter: "all",
  selectedSkill: "",
  search: "",
  view: "grid",
  activeRepo: null,
  treeCache: new Map(),
};

const els = {
  menuToggle: document.getElementById("menu-toggle"),
  siteNav: document.getElementById("site-nav"),
  themeToggle: document.getElementById("theme-toggle"),
  openCmdBtn: document.getElementById("open-cmd-btn"),
  copyEmailBtn: document.getElementById("copy-email-btn"),
  copyEmailText: document.getElementById("copy-email-text"),
  statStarred: document.getElementById("stat-starred"),
  statPublic: document.getElementById("stat-public"),
  totalKbLabel: document.getElementById("total-kb-label"),
  syncStatus: document.getElementById("sync-status"),
  syncBtn: document.getElementById("sync-github-btn"),
  heroLangBar: document.getElementById("hero-lang-bar"),
  heroLangLegend: document.getElementById("hero-lang-legend"),
  projectFilters: document.getElementById("project-filters"),
  viewButtons: document.querySelectorAll(".view-btn"),
  searchInput: document.getElementById("repo-search"),
  activeFilterNote: document.getElementById("active-filter-note"),
  resultsLive: document.getElementById("results-live"),
  projectGrid: document.getElementById("project-grid"),
  repoTableWrap: document.getElementById("repo-table-wrap"),
  repoTableBody: document.getElementById("repo-table-body"),
  emptyState: document.getElementById("empty-state"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  skillTree: document.getElementById("skill-tree"),
  dialog: document.getElementById("project-dialog"),
  dialogCategory: document.getElementById("dialog-category"),
  dialogTitle: document.getElementById("dialog-title"),
  dialogStatus: document.getElementById("dialog-status"),
  dialogOverview: document.getElementById("dialog-overview"),
  dialogPipeline: document.getElementById("dialog-pipeline"),
  dialogFeatures: document.getElementById("dialog-features"),
  dialogTech: document.getElementById("dialog-tech"),
  dialogCloneCmd: document.getElementById("dialog-clone-cmd"),
  copyCloneBtn: document.getElementById("copy-clone-btn"),
  loadFilesBtn: document.getElementById("load-files-btn"),
  dialogFiles: document.getElementById("dialog-files"),
  dialogGithubLink: document.getElementById("dialog-github-link"),
  dialogCloseBtn: document.getElementById("dialog-close-btn"),
  dialogDismissBtn: document.getElementById("dialog-dismiss-btn"),
  cmdDialog: document.getElementById("cmd-dialog"),
  cmdInput: document.getElementById("cmd-input"),
  cmdResults: document.getElementById("cmd-results"),
  cmdCloseBtn: document.getElementById("cmd-close-btn"),
  toastRegion: document.getElementById("toast-region"),
};

function getCategoryBucket(repo) {
  if (repo.domain === "Full-Stack & Java") return "java";
  if (repo.domain === "Data & Analytics" || repo.domain === "Web3 & AI") return "data-ai";
  return "web-mobile";
}

function getRepoBytes(repo) {
  return Object.values(repo.languages || {}).reduce((sum, val) => sum + val, 0);
}

function formatCodeSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function formatDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Recent";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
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
  setTimeout(() => toast.remove(), 2200);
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

function renderTelemetry() {
  const breakdown = computeLanguageTotals(state.repos);
  els.heroLangBar.innerHTML = breakdown
    .map(
      (item) =>
        `<span style="width: ${Math.max(item.pct, 1.5)}%; background-color: ${item.color};" title="${escapeHtml(item.name)}: ${item.pct}%"></span>`
    )
    .join("");

  els.heroLangLegend.innerHTML = breakdown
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

  els.statStarred.textContent = String(state.repos.length);
  els.statPublic.textContent = String(state.user.public_repos ?? 15);
  const totalBytes = state.repos.reduce((s, r) => s + getRepoBytes(r), 0);
  els.totalKbLabel.textContent = formatCodeSize(totalBytes);
}

function updateFilterBadges() {
  const counts = {
    all: state.repos.length,
    java: state.repos.filter((r) => getCategoryBucket(r) === "java").length,
    "data-ai": state.repos.filter((r) => getCategoryBucket(r) === "data-ai").length,
    "web-mobile": state.repos.filter((r) => getCategoryBucket(r) === "web-mobile").length,
  };

  els.projectFilters.querySelectorAll("[data-filter]").forEach((btn) => {
    const key = btn.dataset.filter;
    const span = btn.querySelector("span");
    if (span) span.textContent = String(counts[key] ?? 0);
    const active = key === state.filter && !state.selectedSkill;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function matchesSearchAndSkill(repo) {
  const haystack = [
    repo.name,
    repo.language,
    repo.domain,
    repo.tagline,
    repo.summary,
    ...(repo.stack || []),
    ...(repo.highlights || []),
  ]
    .join(" ")
    .toLowerCase();

  if (state.selectedSkill && !haystack.includes(state.selectedSkill.toLowerCase())) return false;
  if (state.search.trim() && !haystack.includes(state.search.trim().toLowerCase())) return false;
  if (!state.selectedSkill && state.filter !== "all" && getCategoryBucket(repo) !== state.filter) return false;
  return true;
}

function renderProjects() {
  updateFilterBadges();

  if (state.selectedSkill) {
    els.activeFilterNote.hidden = false;
    els.activeFilterNote.textContent = `Filtered by skill: ${state.selectedSkill} (click pill again to clear)`;
  } else {
    els.activeFilterNote.hidden = true;
  }

  const visible = state.repos.filter(matchesSearchAndSkill);
  els.resultsLive.textContent = `Showing ${visible.length} of ${state.repos.length} repositories`;

  if (visible.length === 0) {
    els.projectGrid.hidden = true;
    els.repoTableWrap.hidden = true;
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;
  els.projectGrid.hidden = state.view !== "grid";
  els.repoTableWrap.hidden = state.view !== "list";

  els.projectGrid.innerHTML = visible
    .map((repo) => {
      const langColor = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      return `
        <article class="repo-card">
          <div class="repo-head">
            <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="repo-title">
              ${escapeHtml(repo.name)}
            </a>
            <span class="repo-badge">★ ${repo.stars} · ${escapeHtml(repo.domain)}</span>
          </div>

          <p class="repo-desc">${escapeHtml(repo.tagline)}</p>

          <div class="repo-foot">
            <span class="repo-meta">
              <span class="repo-lang">
                <span class="lang-dot" style="background-color: ${langColor};" aria-hidden="true"></span>
                <span>${escapeHtml(repo.language || "Multi")}</span>
              </span>
              <span>${escapeHtml(formatCodeSize(getRepoBytes(repo)))}</span>
              <span>·</span>
              <span>${escapeHtml((repo.stack || []).filter((s) => s !== repo.language).slice(0, 2).join(" · "))}</span>
            </span>
            <div class="repo-actions">
              <button type="button" class="repo-action-btn" data-project="${escapeHtml(repo.name)}">Details →</button>
              <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="repo-action-link">Code ↗</a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  els.repoTableBody.innerHTML = visible
    .map((repo) => {
      const langColor = LANGUAGE_COLORS[repo.language] || LANGUAGE_COLORS.Other;
      return `
        <tr>
          <td>
            <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" class="repo-title">
              ${escapeHtml(repo.name)}
            </a>
          </td>
          <td>${escapeHtml(repo.domain)}</td>
          <td>
            <span class="repo-lang">
              <span class="lang-dot" style="background-color: ${langColor};" aria-hidden="true"></span>
              <span>${escapeHtml(repo.language || "Multi")}</span>
            </span>
          </td>
          <td>${escapeHtml(formatCodeSize(getRepoBytes(repo)))}</td>
          <td>${escapeHtml(formatDate(repo.updated_at))}</td>
          <td>
            <button type="button" class="repo-action-btn" data-project="${escapeHtml(repo.name)}">Details</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function openProjectDialog(repoName) {
  const repo = state.repos.find((r) => r.name === repoName);
  if (!repo) return;

  state.activeRepo = repo;
  els.dialogCategory.textContent = `${repo.domain} · ${repo.language || "Multi-stack"}`;
  els.dialogTitle.textContent = repo.name;
  els.dialogStatus.textContent = `${repo.full_name} · ★ ${repo.stars} · ${formatCodeSize(getRepoBytes(repo))}`;
  els.dialogOverview.textContent = repo.summary;

  els.dialogPipeline.innerHTML = (repo.pipeline || [])
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join("");

  els.dialogFeatures.innerHTML = (repo.highlights || [])
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  els.dialogTech.innerHTML = (repo.stack || [])
    .map((item) => `<span>${escapeHtml(item)}</span>`)
    .join("");

  els.dialogCloneCmd.textContent = `git clone ${repo.html_url}.git`;
  els.dialogGithubLink.href = repo.html_url;
  els.dialogFiles.innerHTML = "";
  els.loadFilesBtn.disabled = false;
  els.loadFilesBtn.textContent = "Load root files from GitHub";

  if (state.treeCache.has(repo.full_name)) {
    renderDialogFiles(state.treeCache.get(repo.full_name));
  }

  els.dialog.showModal();
}

function renderDialogFiles(items) {
  els.loadFilesBtn.textContent = `${items.length} root entries loaded`;
  els.dialogFiles.innerHTML = items
    .map(
      (item) => `
      <li>
        <a href="${escapeHtml(item.html_url)}" target="_blank" rel="noopener noreferrer">
          ${escapeHtml(item.type === "dir" ? `${item.name}/` : item.name)}
        </a>
        <span>${escapeHtml(item.type === "dir" ? "DIR" : formatCodeSize(item.size))}</span>
      </li>
    `
    )
    .join("");
}

async function loadLiveFiles() {
  const repo = state.activeRepo;
  if (!repo) return;
  if (state.treeCache.has(repo.full_name)) {
    renderDialogFiles(state.treeCache.get(repo.full_name));
    return;
  }

  els.loadFilesBtn.disabled = true;
  els.loadFilesBtn.textContent = "Loading...";

  try {
    const res = await fetch(`https://api.github.com/repos/${repo.full_name}/contents`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = await res.json();
    const sorted = [...items].sort((a, b) => {
      if (a.type === b.type) return a.name.localeCompare(b.name);
      return a.type === "dir" ? -1 : 1;
    });
    state.treeCache.set(repo.full_name, sorted);
    renderDialogFiles(sorted);
  } catch (_) {
    els.loadFilesBtn.textContent = "GitHub API unavailable — retry";
    els.loadFilesBtn.disabled = false;
  }
}

function renderCmdResults(query) {
  const q = query.trim().toLowerCase();
  const repoActions = state.repos.map((r) => ({
    label: r.name,
    sub: `${r.domain} · ${r.language}`,
    action: () => openProjectDialog(r.name),
  }));

  const utilityActions = [
    { label: "Copy Email: badalkumar6362@gmail.com", sub: "Contact", action: copyEmail },
    { label: "Sync Live from GitHub", sub: "API", action: syncFromGitHub },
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

function toggleTheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const current = meta.content === "light" || meta.content === "dark" ? meta.content : systemDark ? "dark" : "light";
  const target = current === "dark" ? "light" : "dark";
  const systemScheme = systemDark ? "dark" : "light";

  if (target === systemScheme) {
    meta.content = "dark light";
    try { localStorage.removeItem("color-scheme"); } catch (_) {}
    showToast(`Theme synced to system (${systemScheme})`);
  } else {
    meta.content = target;
    try { localStorage.setItem("color-scheme", target); } catch (_) {}
    showToast(`Switched to ${target} theme`);
  }
}

async function copyEmail() {
  try {
    await navigator.clipboard.writeText(GITHUB_USER.email);
    els.copyEmailText.textContent = "Copied: badalkumar6362@gmail.com";
    showToast("Email copied to clipboard");
    setTimeout(() => {
      els.copyEmailText.textContent = GITHUB_USER.email;
    }, 2000);
  } catch (_) {
    showToast("badalkumar6362@gmail.com");
  }
}

function setView(viewName) {
  state.view = viewName;
  els.viewButtons.forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  renderProjects();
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
      stack: [gh.language, ...(gh.topics || [])].filter(Boolean).slice(0, 4),
      pipeline: ["GitHub Repository", "Source Modules", "Build"],
      highlights: [`Live-synced from GitHub (${gh.full_name}).`],
    };
  });
}

async function syncFromGitHub() {
  els.syncBtn.disabled = true;
  els.syncStatus.textContent = "Syncing...";

  try {
    const [userRes, starredRes] = await Promise.all([
      fetch(`https://api.github.com/users/${GITHUB_USER.login}`),
      fetch(`https://api.github.com/users/${GITHUB_USER.login}/starred?per_page=100`),
    ]);
    if (!userRes.ok || !starredRes.ok) throw new Error(`HTTP ${starredRes.status}`);

    const [userData, starredData] = await Promise.all([userRes.json(), starredRes.json()]);
    state.user = { ...state.user, ...userData };
    state.repos = mergeLiveStarredRepos(starredData);

    try {
      localStorage.setItem(
        STORAGE_CACHE_KEY,
        JSON.stringify({ timestamp: Date.now(), user: state.user, repos: state.repos })
      );
    } catch (_) {}

    renderTelemetry();
    renderProjects();
    els.syncStatus.textContent = `Live synced (${state.repos.length})`;
    showToast(`Synced ${state.repos.length} starred repositories`);
  } catch (_) {
    els.syncStatus.textContent = "Verified snapshot";
    showToast("GitHub API unavailable — showing verified snapshot");
  } finally {
    els.syncBtn.disabled = false;
  }
}

function bindEvents() {
  els.menuToggle.addEventListener("click", () => {
    const expanded = els.menuToggle.getAttribute("aria-expanded") === "true";
    els.menuToggle.setAttribute("aria-expanded", String(!expanded));
    els.siteNav.classList.toggle("is-open", !expanded);
  });

  els.siteNav.addEventListener("click", (event) => {
    if (event.target.tagName === "A") {
      els.menuToggle.setAttribute("aria-expanded", "false");
      els.siteNav.classList.remove("is-open");
    }
  });

  els.projectFilters.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-filter]");
    if (!btn) return;
    state.selectedSkill = "";
    els.skillTree.querySelectorAll(".skill-item").forEach((n) => n.classList.remove("is-selected"));
    state.filter = btn.dataset.filter;
    renderProjects();
  });

  els.viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  let searchTimer = null;
  els.searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = els.searchInput.value;
      renderProjects();
    }, 100);
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.filter = "all";
    state.selectedSkill = "";
    state.search = "";
    els.searchInput.value = "";
    els.skillTree.querySelectorAll(".skill-item").forEach((n) => n.classList.remove("is-selected"));
    renderProjects();
  });

  els.skillTree.addEventListener("click", (event) => {
    const chip = event.target.closest(".skill-item");
    if (!chip) return;
    const skill = chip.dataset.skill;
    const clearing = state.selectedSkill === skill;
    els.skillTree.querySelectorAll(".skill-item").forEach((n) => n.classList.remove("is-selected"));
    if (clearing) {
      state.selectedSkill = "";
    } else {
      state.selectedSkill = skill;
      chip.classList.add("is-selected");
      document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
    }
    renderProjects();
  });

  const handleOpen = (event) => {
    const btn = event.target.closest("[data-project]");
    if (btn) openProjectDialog(btn.dataset.project);
  };
  els.projectGrid.addEventListener("click", handleOpen);
  els.repoTableBody.addEventListener("click", handleOpen);

  els.dialogCloseBtn.addEventListener("click", () => els.dialog.close());
  els.dialogDismissBtn.addEventListener("click", () => els.dialog.close());
  els.loadFilesBtn.addEventListener("click", loadLiveFiles);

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
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) {
        meta.content = event.newValue === "light" || event.newValue === "dark" ? event.newValue : "dark light";
      }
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
      state.user = parsed.user || state.user;
      state.repos = parsed.repos;
    }
  } catch (_) {}
}

function init() {
  hydrateCachedSync();
  setupDialogDismissFallback(els.dialog);
  setupDialogDismissFallback(els.cmdDialog);
  updateFilterBadges();
  renderTelemetry();
  renderProjects();
  bindEvents();
}

init();
