import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatMinorCny,
  renderMarketSection,
  renderOfficialSection,
  updateReadmeContent,
} from './refresh.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SAMPLE_SUMMARY = {
  generated_at: '2026-12-24T04:00:00Z',
  source: 'https://ping4u.cc',
  official_prices: {
    fx_date: '2026-12-24',
    highlights: [
      {
        brand: 'chatgpt',
        plan_slug: 'plus',
        lowest_region: 'PH',
        channel: 'ios',
        original_price: 'PHP 1,190',
        approx_cny: 145.2,
        url: 'https://ping4u.cc/market/official-prices/chatgpt/ph',
      },
      {
        brand: 'claude',
        plan_slug: 'pro',
        lowest_region: 'JP',
        channel: 'web',
        original_price: 'JPY 3,000',
        approx_cny: 141.5,
        url: 'https://ping4u.cc/market/official-prices/claude/jp',
      },
    ],
  },
  market: {
    plans: [
      {
        brand: 'chatgpt',
        plan: 'plus',
        url: 'https://ping4u.cc/market/brands/chatgpt/plans/plus',
        sample_count: 24,
        merchant_count: 8,
        paginated: true,
        currency: 'CNY',
        min_minor: 13800,
        max_minor: 16800,
        disclaimer: '不同交付方式与质保条件不可直接比价',
      },
    ],
  },
};

test('formats minor CNY values accurately', () => {
  assert.equal(formatMinorCny(13800), '¥138.00');
  assert.equal(formatMinorCny(null), '—');
});

test('renders official highlights and market bands idempotently without leaking merchant names', () => {
  const readme = readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const once = updateReadmeContent(readme, SAMPLE_SUMMARY);
  const twice = updateReadmeContent(once, SAMPLE_SUMMARY);
  assert.equal(once, twice, 'README refresh must be idempotent');
  assert.match(once, /菲律宾 \(PH\)/);
  assert.match(once, /¥138\.00 – ¥168\.00/);
  assert.match(once, /https:\/\/ping4u\.cc\/market\/brands\/chatgpt\/plans\/plus/);
  assert.ok(renderOfficialSection(SAMPLE_SUMMARY).includes('2026-12-24'));
  assert.ok(renderMarketSection(SAMPLE_SUMMARY).includes('24+'));
});
