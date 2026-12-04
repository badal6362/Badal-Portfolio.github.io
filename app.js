import { GITHUB_USER, STARRED_REPOS } from "./data.js";

const STORAGE_CACHE_KEY = "badal6362_starred_cache_v1";

const state = {
  user: { ...GITHUB_USER },
  repos: [...STARRED_REPOS],
  filter: "all",
  selectedSkill: "",
  activeRepo: null,
  treeCache: new Map(),
};

const els = {
  menuToggle: document.querySelector(".menu-toggle"),
  siteNav: document.getElementById("site-nav"),
  themeToggle: document.getElementById("theme-toggle"),
  statStarred: document.getElementById("stat-starred"),
  statPublic: document.getElementById("stat-public"),
  totalKbLabel: document.getElementById("total-kb-label"),
  syncStatus: document.getElementById("sync-status"),
  syncBtn: document.getElementById("sync-github-btn"),
  projectFilters: document.getElementById("project-filters"),
  activeFilterNote: document.getElementById("active-filter-note"),
  projectGrid: document.getElementById("project-grid"),
  skillTree: document.getElementById("skill-tree"),
  copyEmailBtn: document.getElementById("copy-email-btn"),
  dialog: document.getElementById("project-dialog"),
  dialogCategory: document.getElementById("dialog-category"),
  dialogStatus: document.getElementById("dialog-status"),
  dialogTitle: document.getElementById("dialog-title"),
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

function renderProjectArt(repo) {
  switch (repo.name) {
    case "AI-Financial-Agent-Dashboard":
      return `
        <div class="project-art art-hedge" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="hedge-core">
            <span>AI · EIP-712</span>
            <small>TRADE EXECUTOR · SOLIDITY</small>
          </div>
        </div>
      `;
    case "Supply-Chain-Analytics-Inventory-Control-Tower":
      return `
        <div class="project-art art-supply" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="expense-screen">
            <span>CONTROL TOWER</span>
            <strong>OTIF · 95% ROP</strong>
            <div><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
          </div>
        </div>
      `;
    case "fintech-fraud-analytics-mysql":
      return `
        <div class="project-art art-fraud" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="expense-screen">
            <span>MYSQL 8.0 WINDOW ENGINE</span>
            <strong>Risk Score 0–100</strong>
            <div><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
          </div>
        </div>
      `;
    case "leaveFlow":
      return `
        <div class="project-art art-leave" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div>
            <div class="route-flow"><span>PENDING</span><i></i><b>✦</b><i></i><span>APPROVED</span></div>
            <div class="route-stamp">SPRING BOOT · PESSIMISTIC LOCK</div>
          </div>
        </div>
      `;
    case "studentX":
      return `
        <div class="project-art art-social" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="orbit-card">
            <span>StudentX</span>
            <small>POSTGRESQL · WEBSOCKET STOMP</small>
          </div>
        </div>
      `;
    case "Personal_notes_manager":
      return `
        <div class="project-art art-notes" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="notes-frame">
            <span>SPRING DATA JPA · CRUD</span>
            <i></i><i></i><i></i>
          </div>
        </div>
      `;
    case "Smart-Initiative-Community-Dashboard":
      return `
        <div class="project-art art-civic" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="civic-ui">
            <span>COMMUNITY INITIATIVES</span>
            <div class="civic-map"><i></i><i></i><i></i><b>+</b></div>
            <strong>SMICD Portal</strong>
          </div>
        </div>
      `;
    case "HABIT-TRACKER":
      return `
        <div class="project-art art-habit" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="habit-matrix">
            <span>STREAK HEATMAP · XP</span>
            <div class="habit-cells">
              <i class="on"></i><i class="hi"></i><i class="on"></i><i></i><i class="on"></i><i class="hi"></i><i class="on"></i>
              <i class="hi"></i><i class="on"></i><i></i><i class="on"></i><i class="hi"></i><i class="on"></i><i class="hi"></i>
            </div>
          </div>
        </div>
      `;
    default:
      return `
        <div class="project-art art-pet" role="img" aria-label="Preview for ${escapeHtml(repo.name)}">
          <div class="expense-screen">
            <span>ANDROID · SQLITE</span>
            <strong>Expense Ledger</strong>
            <div><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
          </div>
        </div>
      `;
  }
}

function updateStats() {
  els.statStarred.textContent = String(state.repos.length).padStart(2, "0");
  els.statPublic.textContent = String(state.user.public_repos ?? 15);
  const totalBytes = state.repos.reduce((s, r) => s + getRepoBytes(r), 0);
  els.totalKbLabel.textContent = formatCodeSize(totalBytes);

  const counts = {
    all: state.repos.length,
    java: state.repos.filter((r) => getCategoryBucket(r) === "java").length,
    "data-ai": state.repos.filter((r) => getCategoryBucket(r) === "data-ai").length,
    "web-mobile": state.repos.filter((r) => getCategoryBucket(r) === "web-mobile").length,
  };

  els.projectFilters.querySelectorAll("[data-filter]").forEach((btn) => {
    const key = btn.dataset.filter;
    const span = btn.querySelector("span");
    if (span) span.textContent = String(counts[key] ?? 0).padStart(2, "0");
    const active = key === state.filter && !state.selectedSkill;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function matchesSkill(repo, skill) {
  if (!skill) return true;
  const q = skill.toLowerCase();
  const hay = [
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
  return hay.includes(q);
}

function renderProjects() {
  updateStats();

  if (state.selectedSkill) {
    els.activeFilterNote.hidden = false;
    els.activeFilterNote.textContent = `FILTERED BY SKILL: ${state.selectedSkill.toUpperCase()} (CLICK AGAIN TO CLEAR)`;
  } else {
    els.activeFilterNote.hidden = true;
  }

  els.projectGrid.innerHTML = state.repos
    .map((repo) => {
      const cat = getCategoryBucket(repo);
      const hidden = state.selectedSkill
        ? !matchesSkill(repo, state.selectedSkill)
        : state.filter !== "all" && cat !== state.filter;
      const tagsHtml = (repo.stack || [])
        .slice(0, 4)
        .map((t) => `<span>${escapeHtml(t)}</span>`)
        .join("");

      return `
        <article class="project-card" data-category="${escapeHtml(cat)}" ${hidden ? "hidden" : ""}>
          ${renderProjectArt(repo)}
          <div class="project-card-body">
            <div class="project-card-top">
              <span class="project-kind">${escapeHtml(repo.domain.toUpperCase())}</span>
              <span class="status-tag">STARRED ★ ${repo.stars}</span>
            </div>
            <h3>${escapeHtml(repo.name)}</h3>
            <p>${escapeHtml(repo.tagline)}</p>
            <div class="tech-tags">${tagsHtml}</div>
            <div class="project-card-actions">
              <button class="details-button" type="button" data-project="${escapeHtml(repo.name)}">
                View Details <span>↗</span>
              </button>
              <a class="icon-link" href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(repo.name)} GitHub repository">
                GH ↗
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function openProjectDialog(repoName) {
  const repo = state.repos.find((r) => r.name === repoName);
  if (!repo) return;

  state.activeRepo = repo;
  els.dialogCategory.textContent = `${repo.domain.toUpperCase()} · ${repo.language || "MULTI-STACK"}`;
  els.dialogStatus.textContent = `STARRED (★ ${repo.stars}) · ${formatCodeSize(getRepoBytes(repo))}`;
  els.dialogTitle.textContent = repo.name;
  els.dialogOverview.textContent = repo.summary;
  els.dialogPipeline.textContent = (repo.pipeline || []).join(" → ");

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
  els.loadFilesBtn.textContent = "Load live repo files ↓";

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
  els.loadFilesBtn.textContent = "Loading from GitHub...";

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
  els.syncStatus.textContent = "SYNCING WITH GITHUB...";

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

    renderProjects();
    els.syncStatus.textContent = `LIVE SYNCED · ${state.repos.length} STARRED REPOS`;
    showToast(`Synced ${state.repos.length} starred repositories`);
  } catch (_) {
    els.syncStatus.textContent = `VERIFIED SNAPSHOT · ${state.repos.length} REPOS`;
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
    els.skillTree.querySelectorAll(".skill-node").forEach((n) => n.classList.remove("is-selected"));
    state.filter = btn.dataset.filter;
    renderProjects();
  });

  els.skillTree.addEventListener("click", (event) => {
    const node = event.target.closest(".skill-node");
    if (!node) return;
    const skill = node.dataset.skill;
    const clearing = state.selectedSkill === skill;
    els.skillTree.querySelectorAll(".skill-node").forEach((n) => n.classList.remove("is-selected"));
    if (clearing) {
      state.selectedSkill = "";
    } else {
      state.selectedSkill = skill;
      node.classList.add("is-selected");
      document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
    }
    renderProjects();
  });

  els.projectGrid.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-project]");
    if (!btn) return;
    openProjectDialog(btn.dataset.project);
  });

  els.dialogCloseBtn.addEventListener("click", () => els.dialog.close());
  els.loadFilesBtn.addEventListener("click", loadLiveFiles);

  els.copyCloneBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(els.dialogCloneCmd.textContent);
      showToast("Clone command copied");
    } catch (_) {
      showToast("Copy failed");
    }
  });

  els.copyEmailBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(GITHUB_USER.email);
      showToast("Copied badalkumar6362@gmail.com");
    } catch (_) {
      showToast("Copy failed — badalkumar6362@gmail.com");
    }
  });

  els.syncBtn.addEventListener("click", syncFromGitHub);

  els.themeToggle?.addEventListener("click", () => {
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
      showToast(`Switched to ${target} mode`);
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "color-scheme") {
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) {
        meta.content = event.newValue === "light" || event.newValue === "dark" ? event.newValue : "dark light";
      }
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
  renderProjects();
  bindEvents();
}

init();
