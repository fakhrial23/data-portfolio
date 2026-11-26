import assert from 'node:assert/strict';
import test from 'node:test';
import { cardSummary, glanceFacts, introLinks, orderProjects } from '../src/lib/home.mjs';

const p = (category, slug, featured = false) => ({ category, slug, featured });
const ids = (list) => list.map((x) => `${x.category}/${x.slug}`);

test('orderProjects: featured first, then category, then slug; input is not mutated', () => {
  const input = [p('retail', 'b'), p('fintech', 'z'), p('retail', 'a'), p('fintech', 'a', true)];
  const before = ids(input);
  assert.deepEqual(ids(orderProjects(input)), ['fintech/a', 'fintech/z', 'retail/a', 'retail/b']);
  assert.deepEqual(ids(input), before);
});

test('orderProjects: a featured project in a later category still comes first', () => {
  const input = [p('fintech', 'a'), p('retail', 'x', true)];
  assert.deepEqual(ids(orderProjects(input)), ['retail/x', 'fintech/a']);
});

test('orderProjects: empty list gives an empty list; no featured keeps category/slug order', () => {
  assert.deepEqual(orderProjects([]), []);
  assert.deepEqual(ids(orderProjects([p('b', '2'), p('a', '9'), p('b', '1')])), ['a/9', 'b/1', 'b/2']);
});

test('introLinks: empty, missing or whitespace-only fields are hidden', () => {
  assert.deepEqual(introLinks({}), []);
  assert.deepEqual(introLinks({ linkedin: '', github: '   ', email: '' }), []);
});

test('introLinks: LinkedIn, GitHub, Email in that order, with the email as mailto:', () => {
  const links = introLinks({
    email: 'me@example.com',
    github: 'https://github.com/me',
    linkedin: 'https://www.linkedin.com/in/me',
  });
  assert.deepEqual(links, [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/me' },
    { label: 'GitHub', href: 'https://github.com/me' },
    { label: 'Email', href: 'mailto:me@example.com' },
  ]);
});

test('introLinks: whitespace around values is trimmed', () => {
  assert.deepEqual(introLinks({ email: '  me@example.com ', linkedin: ' https://l.in/x ' }), [
    { label: 'LinkedIn', href: 'https://l.in/x' },
    { label: 'Email', href: 'mailto:me@example.com' },
  ]);
});

test('cardSummary: a featured project shows its one-sentence finding; others show the summary', () => {
  const meta = { headline: 'Returning customers are the growth.', summary: 'Longer summary.' };
  assert.equal(cardSummary({ featured: true, meta }), 'Returning customers are the growth.');
  assert.equal(cardSummary({ featured: false, meta }), 'Longer summary.');
});

test('cardSummary: a featured project without a headline falls back to the summary; nothing gives an empty string', () => {
  assert.equal(cardSummary({ featured: true, meta: { summary: 'S' } }), 'S');
  assert.equal(cardSummary({ featured: true, meta: { headline: '   ', summary: 'S' } }), 'S');
  assert.equal(cardSummary({ featured: false, meta: {} }), '');
});

const proj = (name, passed) => ({
  meta: { dataset: { name } },
  quality: passed === null ? null : { checks: passed, passed },
});

test('glanceFacts: no projects gives no facts', () => {
  assert.deepEqual(glanceFacts([]), []);
});

test('glanceFacts: counts projects, distinct public datasets and passed data checks', () => {
  const facts = glanceFacts([proj('Olist', 12), proj('Olist', 8), proj(' Lending Club ', 5)]);
  assert.deepEqual(facts, [
    { label: 'Projects', value: 3 },
    { label: 'Public datasets', value: 2 },
    { label: 'Data checks passed', value: 25 },
  ]);
});

test('glanceFacts: dataset names are compared ignoring case and surrounding spaces', () => {
  const facts = glanceFacts([proj('Lending Club', null), proj('lending club ', null)]);
  assert.deepEqual(facts, [
    { label: 'Projects', value: 2 },
    { label: 'Public dataset', value: 1 },
  ]);
});

test('glanceFacts: facts that are zero are hidden, and singular labels are used for one', () => {
  assert.deepEqual(glanceFacts([proj('Olist', null)]), [
    { label: 'Project', value: 1 },
    { label: 'Public dataset', value: 1 },
  ]);
  assert.deepEqual(glanceFacts([proj('', 1)]), [
    { label: 'Project', value: 1 },
    { label: 'Data check passed', value: 1 },
  ]);
});

test('glanceFacts: a missing dataset, quality file or non-numeric passed count never throws or counts', () => {
  const odd = [{ meta: {} }, { meta: { dataset: null }, quality: { passed: 'x' } }];
  assert.deepEqual(glanceFacts(odd), [{ label: 'Projects', value: 2 }]);
});

test('cardSummary: an explicit card_summary wins over the headline and the summary', () => {
  const meta = { headline: 'Finding.', summary: 'Long summary.', card_summary: '  Short card text.  ' };
  assert.equal(cardSummary({ featured: true, meta }), 'Short card text.');
  assert.equal(cardSummary({ featured: false, meta }), 'Short card text.');
  assert.equal(cardSummary({ featured: false, meta: { summary: 'S', card_summary: '   ' } }), 'S');
});
