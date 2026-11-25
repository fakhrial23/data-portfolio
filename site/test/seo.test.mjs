import assert from 'node:assert/strict';
import test from 'node:test';
import { socialMeta } from '../src/lib/seo.mjs';

const base = {
  title: 'About | Jane Doe',
  description: 'Data analyst.',
  siteName: 'Jane Doe',
  imageAlt: 'Jane Doe: Data Analyst',
  pagePath: '/data-portfolio/about/',
  imagePath: '/data-portfolio/og.png',
};
const find = (meta, key) => meta.tags.find((t) => t.property === key || t.name === key)?.content;

test('socialMeta: with a site origin, page and image URLs are absolute and keep the base path', () => {
  const m = socialMeta({ ...base, origin: 'https://jane.github.io' });
  assert.equal(m.canonical, 'https://jane.github.io/data-portfolio/about/');
  assert.equal(find(m, 'og:url'), 'https://jane.github.io/data-portfolio/about/');
  assert.equal(find(m, 'og:image'), 'https://jane.github.io/data-portfolio/og.png');
  assert.equal(find(m, 'twitter:image'), 'https://jane.github.io/data-portfolio/og.png');
  assert.equal(find(m, 'twitter:card'), 'summary_large_image');
  assert.equal(find(m, 'og:image:width'), '1200');
  assert.equal(find(m, 'og:image:height'), '630');
  assert.equal(find(m, 'og:image:alt'), 'Jane Doe: Data Analyst');
});

test('socialMeta: the basic tags are always present', () => {
  const m = socialMeta({ ...base, origin: 'https://jane.github.io' });
  assert.equal(find(m, 'og:type'), 'website');
  assert.equal(find(m, 'og:title'), 'About | Jane Doe');
  assert.equal(find(m, 'og:description'), 'Data analyst.');
  assert.equal(find(m, 'og:site_name'), 'Jane Doe');
  assert.equal(find(m, 'twitter:title'), 'About | Jane Doe');
  assert.equal(find(m, 'twitter:description'), 'Data analyst.');
});

test('socialMeta: without a site origin no url or image is emitted (a relative og:image would be wrong)', () => {
  const m = socialMeta({ ...base, origin: undefined });
  assert.equal(m.canonical, null);
  for (const key of ['og:url', 'og:image', 'og:image:width', 'og:image:alt', 'twitter:image']) {
    assert.equal(find(m, key), undefined, key);
  }
  assert.equal(find(m, 'twitter:card'), 'summary');
  assert.equal(find(m, 'og:title'), 'About | Jane Doe');
});

test('socialMeta: long descriptions are cut at 200 characters and whitespace is collapsed', () => {
  const long = `word  \n ${'x'.repeat(400)}`;
  const d = find(socialMeta({ ...base, origin: 'https://a.io', description: long }), 'og:description');
  assert.ok(d.length <= 200);
  assert.ok(d.endsWith('…'));
  assert.ok(!/\s{2,}/.test(d));
});

test('socialMeta: an empty description drops the description tags instead of emitting empty ones', () => {
  const m = socialMeta({ ...base, origin: 'https://a.io', description: '   ' });
  assert.equal(find(m, 'og:description'), undefined);
  assert.equal(find(m, 'twitter:description'), undefined);
});

test('socialMeta: no tag has empty content', () => {
  const m = socialMeta({ ...base, origin: 'https://jane.github.io' });
  assert.ok(m.tags.every((t) => typeof t.content === 'string' && t.content.length > 0));
});
