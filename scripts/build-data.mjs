import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CATEGORIES_DIR = path.join(ROOT, 'categories');
const OUT_FILE = path.join(ROOT, 'docs', 'data', 'tools.json');

const CATEGORY_META = {
  'productivity.md': { slug: 'productivity', name: 'Productivity', icon: '🧩' },
  'developer-tools.md': { slug: 'developer-tools', name: 'Developer Tools', icon: '👨‍💻' },
  'privacy-security.md': { slug: 'privacy-security', name: 'Privacy & Security', icon: '🔒' },
  'ai-tools.md': { slug: 'ai-tools', name: 'AI Tools', icon: '🤖' },
  'web-tools-no-install.md': { slug: 'web-tools-no-install', name: 'Zero-Install Web Apps', icon: '🌐' },
  'accessibility.md': { slug: 'accessibility', name: 'Accessibility', icon: '♿' },
  'design-color.md': { slug: 'design-color', name: 'Design & Color', icon: '🎨' },
  'misc.md': { slug: 'misc', name: 'Misc', icon: '🗂️' },
  'seo-marketing.md': { slug: 'seo-marketing', name: 'SEO & Marketing', icon: '📈' },
  'social-media.md': { slug: 'social-media', name: 'Social Media', icon: '📱' },
  'video-audio-media.md': { slug: 'video-audio-media', name: 'Video, Audio & Media', icon: '🎬' },
  'writing-reading-research.md': { slug: 'writing-reading-research', name: 'Writing & Research', icon: '📖' },
  'shopping-deals.md': { slug: 'shopping-deals', name: 'Shopping & Deals', icon: '🛍️' },
  'osint-networking.md': { slug: 'osint-networking', name: 'OSINT & Networking', icon: '🕵️' },
  'learning-coding.md': { slug: 'learning-coding', name: 'Learning & Coding', icon: '🎓' },
  'addition-list-1.md': { slug: 'addition-list-1', name: 'Community Batch', icon: '🆕' },
};

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function parsePlatforms(raw) {
  const known = ['Chrome', 'Firefox', 'Edge', 'Brave', 'Safari', 'Opera', 'Web'];
  const found = [];
  for (const p of known) {
    if (new RegExp(`\\b${p}\\b`, 'i').test(raw)) {
      found.push(p);
    }
  }
  return found.length ? found : ['Web'];
}

function parseCategoryFile(fileName, content) {
  const meta = CATEGORY_META[fileName];
  if (!meta) return [];

  const lines = content.split(/\r?\n/);
  const entries = [];
  let current = null;

  for (const line of lines) {
    const headingMatch = line.match(/^### \[([^\]]+)\]\((https?:\/\/[^)]+)\)\s*$/);
    if (headingMatch) {
      if (current && current.description) entries.push(current);
      const name = headingMatch[1].trim();
      const url = headingMatch[2].trim();
      let domain = '';
      try {
        domain = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        domain = '';
      }
      current = {
        id: `${meta.slug}-${slugify(name)}`,
        name,
        url,
        domain,
        category: meta.name,
        categorySlug: meta.slug,
        categoryIcon: meta.icon,
        platforms: ['Web'],
        description: '',
        isOpenSource: /github\.com/i.test(url),
        hasFreeTierNote: false,
      };
      continue;
    }

    if (!current) continue;

    const metaMatch = line.match(/^\*\*Category:\*\*\s*(.+?)\s*·\s*\*\*Platforms:\*\*\s*(.+?)\s*$/);
    if (metaMatch) {
      current.platforms = parsePlatforms(metaMatch[2]);
      continue;
    }

    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('---') && !trimmed.startsWith('## ')) {
      current.description = current.description ? `${current.description} ${trimmed}` : trimmed;
      if (/open[- ]source/i.test(current.description)) current.isOpenSource = true;
      if (/free[- ]tier|freemium/i.test(current.description)) current.hasFreeTierNote = true;
    }
  }

  if (current && current.description) entries.push(current);
  return entries;
}

const files = fs.readdirSync(CATEGORIES_DIR).filter((f) => f.endsWith('.md')).sort((a, b) => {
  if (a === 'addition-list-1.md') return 1;
  if (b === 'addition-list-1.md') return -1;
  return a.localeCompare(b);
});

const seenNames = new Set();
const tools = [];
let totalRaw = 0;

for (const file of files) {
  if (file === 'awesome-references.md') continue;
  const content = fs.readFileSync(path.join(CATEGORIES_DIR, file), 'utf8');
  const parsed = parseCategoryFile(file, content);
  totalRaw += parsed.length;

  for (const item of parsed) {
    const key = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    tools.push(item);
  }
}

const categoryCounts = {};
for (const t of tools) {
  categoryCounts[t.categorySlug] = (categoryCounts[t.categorySlug] || 0) + 1;
}

const categories = Object.values(CATEGORY_META)
  .filter((c) => categoryCounts[c.slug] > 0)
  .map((c) => ({ ...c, count: categoryCounts[c.slug] }));

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(
  OUT_FILE,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      totalRawEntries: totalRaw,
      uniqueToolsCount: tools.length,
      categories,
      tools,
    },
    null,
    2
  )
);

console.log(`Built ${OUT_FILE}: ${tools.length} unique tools (${totalRaw} total entries) across ${categories.length} categories.`);
