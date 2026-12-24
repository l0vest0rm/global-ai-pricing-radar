#!/usr/bin/env node
/**
 * Zero-dependency refresher for global-ai-pricing-radar.
 * Fetches anonymized aggregate summary from https://ping4u.cc/api/public/seo-summary.json
 * and idempotently updates marked sections in README.md + data/summary-snapshot.json.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const README_PATH = path.join(ROOT, 'README.md');
const SNAPSHOT_PATH = path.join(ROOT, 'data', 'summary-snapshot.json');
const DEFAULT_ENDPOINT =
  process.env.PING4U_SUMMARY_URL || 'https://ping4u.cc/api/public/seo-summary.json';

const BRAND_LABELS = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini / Google AI',
  grok: 'Grok',
};

const PLAN_LABELS = {
  plus: 'Plus',
  pro: 'Pro',
  'pro-annual': 'Pro 年付',
  pro100: 'Pro 100',
  pro200: 'Pro 200',
  'team-business': 'Business (原 Team)',
  'codex-credits': 'Codex Credits',
  max5x: 'Max 5x',
  'max-5x': 'Max 5x',
  max20x: 'Ultra / Max 20x',
  'max-20x': 'Ultra / Max 20x',
  ultra: 'Ultra',
  ultra5x: 'Ultra 5x',
  ultra20x: 'Ultra 20x',
  super: 'SuperGrok',
  supergrok: 'SuperGrok',
  go: 'Go',
};

const CHANNEL_LABELS = {
  web: 'Web 官网',
  ios: 'App Store (iOS)',
  android: 'Google Play',
  google_play: 'Google Play',
};

const REGION_LABELS = {
  US: '美国 (US)',
  JP: '日本 (JP)',
  PH: '菲律宾 (PH)',
  TR: '土耳其 (TR)',
  ID: '印尼 (ID)',
  EG: '埃及 (EG)',
  IN: '印度 (IN)',
  SG: '新加坡 (SG)',
  BR: '巴西 (BR)',
  NG: '尼日利亚 (NG)',
  PK: '巴基斯坦 (PK)',
  VN: '越南 (VN)',
  MY: '马来西亚 (MY)',
  TH: '泰国 (TH)',
  GB: '英国 (GB)',
  DE: '德国 (DE)',
  CA: '加拿大 (CA)',
  AU: '澳大利亚 (AU)',
  NZ: '新西兰 (NZ)',
  KR: '韩国 (KR)',
};

export function formatMinorCny(minor) {
  if (typeof minor !== 'number' || !Number.isFinite(minor)) return '—';
  return `¥${(minor / 100).toFixed(2)}`;
}

export function formatApproxCny(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return `约 ¥${val.toFixed(2)}`;
}

function escapeCell(s) {
  return String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

export function renderOfficialSection(summary) {
  const op = summary?.official_prices || {};
  const highlights = Array.isArray(op.highlights) ? op.highlights : [];
  if (!highlights.length) {
    return '_当前快照暂未返回官方地区价摘要，请直接查看 [Ping4U 全球官方订阅地区价](https://ping4u.cc/market/official-prices)。_';
  }
  const fxDate = op.fx_date || (summary.generated_at || '').slice(0, 10) || '—';
  const lines = [
    `> 快照时间：\`${escapeCell(summary.generated_at || fxDate)}\` ｜ 参考汇率日期：\`${escapeCell(fxDate)}\` ｜ 来源：[Ping4U 官方订阅地区价](https://ping4u.cc/market/official-prices)`,
    '',
    '| 品牌 | 套餐档位 | 监测最低区 | 渠道 | 原币标价 | 约合人民币 | 实时明细 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
  ];
  for (const row of highlights) {
    const brand = BRAND_LABELS[row.brand] || row.brand || '—';
    const plan = PLAN_LABELS[row.plan_slug] || row.plan_slug || '—';
    const region = REGION_LABELS[row.lowest_region] || row.lowest_region || '—';
    const channel = CHANNEL_LABELS[row.channel] || row.channel || '—';
    const orig = escapeCell(row.original_price || '—');
    const cny = formatApproxCny(row.approx_cny);
    const url = typeof row.url === 'string' && row.url.startsWith('https://ping4u.cc/')
      ? row.url
      : 'https://ping4u.cc/market/official-prices';
    lines.push(
      `| **${escapeCell(brand)}** | ${escapeCell(plan)} | ${escapeCell(region)} | ${escapeCell(channel)} | \`${orig}\` | **${cny}** | [核对全区价 →](${url}) |`
    );
  }
  return lines.join('\n');
}

export function renderMarketSection(summary) {
  const plans = Array.isArray(summary?.market?.plans) ? summary.market.plans : [];
  if (!plans.length) {
    return '_当前快照暂未返回第三方匿名比价区间，请直接查看 [Ping4U AI 实时比价](https://ping4u.cc/market)。_';
  }
  const lines = [
    `> 快照时间：\`${escapeCell(summary.generated_at || '—')}\` ｜ 口径：仅统计去商家名、剔除占位定金与灰产后的公开样本区间（未逐一展开手续费与限定条件，请点右侧链接核对）`,
    '',
    '| 品牌与档位 | 样本数 | 匿名商家数 | 参考区间 (CNY) | 口径说明 | 含费明细 |',
    '| :--- | :---: | :---: | :--- | :--- | :--- |',
  ];
  for (const row of plans) {
    const brand = BRAND_LABELS[row.brand] || row.brand || '—';
    const plan = PLAN_LABELS[row.plan] || row.plan || '—';
    const count = `${row.sample_count ?? 0}${row.paginated ? '+' : ''}`;
    const merchants = `${row.merchant_count ?? 0}`;
    const range =
      row.min_minor != null && row.max_minor != null
        ? `${formatMinorCny(row.min_minor)} – ${formatMinorCny(row.max_minor)}`
        : '—';
    const disclaimer = escapeCell(row.disclaimer || '不含差异化交付与质保口径');
    const url = typeof row.url === 'string' && row.url.startsWith('https://ping4u.cc/')
      ? row.url
      : 'https://ping4u.cc/market';
    lines.push(
      `| **${escapeCell(brand)} ${escapeCell(plan)}** | ${count} | ${merchants} | ${range} | ${disclaimer} | [查看明细 →](${url}) |`
    );
  }
  return lines.join('\n');
}

export function replaceMarkedSection(markdown, markerName, content) {
  const start = `<!-- ${markerName}:START -->`;
  const end = `<!-- ${markerName}:END -->`;
  const startIdx = markdown.indexOf(start);
  const endIdx = markdown.indexOf(end);
  if (startIdx < 0 || endIdx < 0 || endIdx < startIdx) {
    throw new Error(`Missing marker pair for ${markerName} in README.md`);
  }
  return (
    markdown.slice(0, startIdx + start.length) +
    '\n' +
    content.trim() +
    '\n' +
    markdown.slice(endIdx)
  );
}

export function updateReadmeContent(readme, summary) {
  let out = replaceMarkedSection(readme, 'AUTO-OFFICIAL', renderOfficialSection(summary));
  out = replaceMarkedSection(out, 'AUTO-MARKET', renderMarketSection(summary));
  return out;
}

async function loadSummary({ endpoint, fixturePath }) {
  if (fixturePath) {
    return { status: 200, data: JSON.parse(readFileSync(fixturePath, 'utf8')) };
  }
  const res = await fetch(endpoint, {
    headers: {
      accept: 'application/json',
      'user-agent': 'global-ai-pricing-radar-bot/1.0 (+https://ping4u.cc)',
    },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 404 || res.status === 503) {
    return { status: res.status, data: null };
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${endpoint}`);
  }
  return { status: res.status, data: await res.json() };
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const strict = args.includes('--strict');
  const fixtureIdx = args.indexOf('--fixture');
  const fixturePath = fixtureIdx >= 0 ? args[fixtureIdx + 1] : null;

  const { status, data } = await loadSummary({
    endpoint: DEFAULT_ENDPOINT,
    fixturePath,
  });

  if (!data) {
    const msg = `Endpoint returned HTTP ${status} (${DEFAULT_ENDPOINT}); keeping existing README unchanged.`;
    if (strict) {
      console.error(msg);
      process.exit(1);
    }
    console.log(msg);
    return;
  }

  const currentReadme = readFileSync(README_PATH, 'utf8');
  const nextReadme = updateReadmeContent(currentReadme, data);

  if (dryRun) {
    console.log('--- DRY RUN: AUTO-OFFICIAL ---\n' + renderOfficialSection(data));
    console.log('\n--- DRY RUN: AUTO-MARKET ---\n' + renderMarketSection(data));
    return;
  }

  mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
  writeFileSync(SNAPSHOT_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
  writeFileSync(README_PATH, nextReadme, 'utf8');
  console.log(
    `Updated README.md and data/summary-snapshot.json (${data.official_prices?.highlights?.length ?? 0} official highlights, ${data.market?.plans?.length ?? 0} market plans).`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
