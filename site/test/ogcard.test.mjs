import assert from 'node:assert/strict';
import test from 'node:test';
import { renderOgCard } from '../tools/og-card.mjs';

const template = '<h1>{{headline}}</h1><p>{{name}} / {{role}}</p><ul>{{skills}}</ul>';
const profile = {
  name: 'Jane Doe',
  role: 'Data & BI Analyst',
  headline: 'I turn <raw> tables into "numbers"',
  skills: ['SQL', 'Python'],
};

test('renderOgCard: fills every placeholder from the profile', () => {
  const html = renderOgCard(profile, template);
  assert.match(html, /Jane Doe/);
  assert.doesNotMatch(html, /\{\{/);
  assert.equal((html.match(/<li class="chip">/g) ?? []).length, 2);
});

test('renderOgCard: profile text is HTML-escaped (an & or < must not break the card)', () => {
  const html = renderOgCard(profile, template);
  assert.match(html, /Data &amp; BI Analyst/);
  assert.match(html, /I turn &lt;raw&gt; tables into &quot;numbers&quot;/);
  assert.doesNotMatch(html, /<raw>/);
});

test('renderOgCard: falls back to the tagline when there is no headline, and handles no skills', () => {
  const html = renderOgCard({ name: 'A', role: 'B', tagline: 'Tag line', skills: [] }, template);
  assert.match(html, /Tag line/);
  assert.doesNotMatch(html, /<li/);
  assert.doesNotMatch(html, /undefined|\{\{/);
});
