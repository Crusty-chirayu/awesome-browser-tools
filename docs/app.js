const STARTER_PACKS = {
  privacy: ['ublock origin', 'ublock origin lite', 'bitwarden', 'clearurls', 'localcdn', 'consent-o-matic', 'privacy badger'],
  developer: ['refined github', 'requestly', 'json formatter', 'wappalyzer', 'react developer tools', 'octolinker', 'modheader'],
  noinstall: ['it-tools', 'cyberchef', 'excalidraw', 'photopea', 'squoosh', 'pairdrop', 'hoppscotch', 'regex101'],
  research: ['zotero connector', 'unpaywall', 'hypothesis', 'obsidian web clipper', 'sponsorblock for youtube', 'markdownload'],
  osint: ['mitaka', 'shodan', 'foxyproxy', 'search by image', 'singlefile', 'ipvfoo', 'vt4browsers (virustotal)'],
};

const state = {
  tools: [],
  categories: [],
  search: '',
  category: 'all',
  platform: 'all',
  pack: 'all',
  ossOnly: false,
  stackOnly: false,
  savedIds: new Set(JSON.parse(localStorage.getItem('abt_saved_ids') || '[]')),
};

const els = {
  searchInput: document.getElementById('searchInput'),
  categoryList: document.getElementById('categoryList'),
  toolsGrid: document.getElementById('toolsGrid'),
  resultsCount: document.getElementById('resultsCount'),
  statsSummary: document.getElementById('statsSummary'),
  emptyState: document.getElementById('emptyState'),
  errorState: document.getElementById('errorState'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  emptyResetBtn: document.getElementById('emptyResetBtn'),
  retryBtn: document.getElementById('retryBtn'),
  ossOnlyToggle: document.getElementById('ossOnlyToggle'),
  stackToggleBtn: document.getElementById('stackToggleBtn'),
  stackCount: document.getElementById('stackCount'),
  exportStackBtn: document.getElementById('exportStackBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIcon: document.getElementById('themeIcon'),
  toast: document.getElementById('toast'),
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.remove('show'), 2200);
}

function initTheme() {
  const saved = localStorage.getItem('abt_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  els.themeIcon.textContent = saved === 'dark' ? '☀' : '☾';
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('abt_theme', next);
  els.themeIcon.textContent = next === 'dark' ? '☀' : '☾';
}

function updateStackUI() {
  els.stackCount.textContent = String(state.savedIds.size);
  els.exportStackBtn.classList.toggle('hidden', state.savedIds.size === 0);
}

function toggleSave(id) {
  if (state.savedIds.has(id)) {
    state.savedIds.delete(id);
    showToast('Removed from My Stack');
  } else {
    state.savedIds.add(id);
    showToast('Saved to My Stack');
  }
  localStorage.setItem('abt_saved_ids', JSON.stringify([...state.savedIds]));
  updateStackUI();
  renderTools();
}

function renderCategories() {
  const frag = document.createDocumentFragment();
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `cat-btn ${state.category === 'all' ? 'active' : ''}`;
  allBtn.innerHTML = `<span class="cat-label"><span>✨</span><span>All Categories</span></span><span class="cat-count">${state.tools.length}</span>`;
  allBtn.addEventListener('click', () => {
    state.category = 'all';
    renderCategories();
    renderTools();
  });
  frag.appendChild(allBtn);

  for (const cat of state.categories) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cat-btn ${state.category === cat.slug ? 'active' : ''}`;
    btn.innerHTML = `<span class="cat-label"><span>${cat.icon}</span><span>${cat.name}</span></span><span class="cat-count">${cat.count}</span>`;
    btn.addEventListener('click', () => {
      state.category = cat.slug;
      renderCategories();
      renderTools();
    });
    frag.appendChild(btn);
  }
  els.categoryList.replaceChildren(frag);
}

function getFilteredTools() {
  const q = state.search.trim().toLowerCase();
  const packList = state.pack !== 'all' ? STARTER_PACKS[state.pack] : null;

  return state.tools.filter((t) => {
    if (state.stackOnly && !state.savedIds.has(t.id)) return false;
    if (state.category !== 'all' && t.categorySlug !== state.category) return false;
    if (state.platform !== 'all' && !t.platforms.includes(state.platform)) return false;
    if (state.ossOnly && !t.isOpenSource) return false;
    if (packList && !packList.includes(t.name.toLowerCase())) return false;
    if (q) {
      const hay = `${t.name} ${t.description} ${t.category} ${t.domain} ${t.platforms.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function createCard(tool) {
  const card = document.createElement('article');
  card.className = 'tool-card';

  const isSaved = state.savedIds.has(tool.id);
  const initial = tool.name.charAt(0).toUpperCase();
  const faviconUrl = tool.domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(tool.domain)}&sz=64` : '';

  const top = document.createElement('div');
  top.className = 'card-top';

  const iconBox = document.createElement('div');
  iconBox.className = 'tool-icon';
  if (faviconUrl) {
    const img = document.createElement('img');
    img.src = faviconUrl;
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      iconBox.textContent = initial;
    });
    iconBox.appendChild(img);
  } else {
    iconBox.textContent = initial;
  }

  const titleWrap = document.createElement('div');
  titleWrap.className = 'card-title-wrap';
  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = tool.name;
  const domain = document.createElement('span');
  domain.className = 'card-domain';
  domain.textContent = tool.domain || tool.category;
  titleWrap.append(title, domain);

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = `save-btn ${isSaved ? 'saved' : ''}`;
  saveBtn.title = isSaved ? 'Remove from My Stack' : 'Save to My Stack';
  saveBtn.setAttribute('aria-label', saveBtn.title);
  saveBtn.textContent = isSaved ? '★' : '☆';
  saveBtn.addEventListener('click', () => toggleSave(tool.id));

  top.append(iconBox, titleWrap, saveBtn);

  const desc = document.createElement('p');
  desc.className = 'card-desc';
  desc.textContent = tool.description;

  const tags = document.createElement('div');
  tags.className = 'card-tags';
  const catTag = document.createElement('span');
  catTag.className = 'tag';
  catTag.textContent = `${tool.categoryIcon} ${tool.category}`;
  tags.appendChild(catTag);

  if (tool.isOpenSource) {
    const ossTag = document.createElement('span');
    ossTag.className = 'tag tag-oss';
    ossTag.textContent = 'Open Source';
    tags.appendChild(ossTag);
  }

  for (const p of tool.platforms.slice(0, 3)) {
    const pt = document.createElement('span');
    pt.className = 'tag';
    pt.textContent = p;
    tags.appendChild(pt);
  }

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const launch = document.createElement('a');
  launch.className = 'launch-link';
  launch.href = tool.url;
  launch.target = '_blank';
  launch.rel = 'noopener noreferrer';
  launch.textContent = 'Launch Tool ↗';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'copy-btn';
  copyBtn.textContent = 'Copy';
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(tool.url);
      showToast(`Copied ${tool.name} link`);
    } catch {
      showToast('Copy failed — use Launch Tool');
    }
  });

  actions.append(launch, copyBtn);
  card.append(top, desc, tags, actions);
  return card;
}

function renderTools() {
  const filtered = getFilteredTools();
  const hasFilters = state.search || state.category !== 'all' || state.platform !== 'all' || state.pack !== 'all' || state.ossOnly || state.stackOnly;

  els.resetFiltersBtn.classList.toggle('hidden', !hasFilters);
  els.resultsCount.textContent = `Showing ${filtered.length} of ${state.tools.length} unique free tools`;

  if (filtered.length === 0) {
    els.toolsGrid.replaceChildren();
    els.emptyState.classList.remove('hidden');
    return;
  }

  els.emptyState.classList.add('hidden');
  const frag = document.createDocumentFragment();
  for (const tool of filtered) {
    frag.appendChild(createCard(tool));
  }
  els.toolsGrid.replaceChildren(frag);
}

function resetFilters() {
  state.search = '';
  state.category = 'all';
  state.platform = 'all';
  state.pack = 'all';
  state.ossOnly = false;
  state.stackOnly = false;
  els.searchInput.value = '';
  els.ossOnlyToggle.checked = false;
  els.stackToggleBtn.setAttribute('aria-pressed', 'false');
  document.querySelectorAll('.pack-chip').forEach((b) => b.classList.toggle('active', b.dataset.pack === 'all'));
  document.querySelectorAll('.filter-chip').forEach((b) => b.classList.toggle('active', b.dataset.platform === 'all'));
  renderCategories();
  renderTools();
}

async function loadData() {
  els.errorState.classList.add('hidden');
  try {
    const res = await fetch('./data/tools.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.tools = data.tools || [];
    state.categories = data.categories || [];
    els.statsSummary.textContent = `${state.tools.length} unique free tools across ${state.categories.length} categories · Zero affiliate spam · Updated from GitHub`;
    renderCategories();
    renderTools();
  } catch {
    els.toolsGrid.replaceChildren();
    els.errorState.classList.remove('hidden');
    els.resultsCount.textContent = 'Failed to load tools';
  }
}

function exportStackMarkdown() {
  const saved = state.tools.filter((t) => state.savedIds.has(t.id));
  if (!saved.length) return;
  const md = [
    '# My Browser Tool Stack',
    '',
    ...saved.map((t) => `- [${t.name}](${t.url}) — ${t.description}`),
    '',
    'Curated via [Awesome Browser Tools](https://github.com/Crusty-chirayu/awesome-browser-tools)',
  ].join('\n');
  navigator.clipboard.writeText(md).then(
    () => showToast(`Copied ${saved.length} tools as Markdown`),
    () => showToast('Could not copy to clipboard')
  );
}

// Event Listeners
els.searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  renderTools();
});

els.ossOnlyToggle.addEventListener('change', (e) => {
  state.ossOnly = e.target.checked;
  renderTools();
});

els.stackToggleBtn.addEventListener('click', () => {
  state.stackOnly = !state.stackOnly;
  els.stackToggleBtn.setAttribute('aria-pressed', String(state.stackOnly));
  renderTools();
});

els.exportStackBtn.addEventListener('click', exportStackMarkdown);
els.themeToggleBtn.addEventListener('click', toggleTheme);
els.resetFiltersBtn.addEventListener('click', resetFilters);
els.emptyResetBtn.addEventListener('click', resetFilters);
els.retryBtn.addEventListener('click', loadData);

document.querySelectorAll('.pack-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.pack = btn.dataset.pack;
    document.querySelectorAll('.pack-chip').forEach((b) => b.classList.toggle('active', b === btn));
    renderTools();
  });
});

document.querySelectorAll('.filter-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.platform = btn.dataset.platform;
    document.querySelectorAll('.filter-chip').forEach((b) => b.classList.toggle('active', b === btn));
    renderTools();
  });
});

document.addEventListener('keydown', (e) => {
  if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && document.activeElement !== els.searchInput) {
    e.preventDefault();
    els.searchInput.focus();
  } else if (e.key === 'Escape' && document.activeElement === els.searchInput) {
    els.searchInput.value = '';
    state.search = '';
    els.searchInput.blur();
    renderTools();
  }
});

initTheme();
updateStackUI();
loadData();
