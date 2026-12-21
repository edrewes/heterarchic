import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const html = await readFile(resolve(root, 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/i)?.[1];
assert.ok(script, 'prototype has an inline script');
new vm.Script(script, { filename: 'site-prototype/index.html' });

const caseMapText = script.match(/const cases\s*=\s*(\{[\s\S]*?\n\};)/)?.[1];
assert.ok(caseMapText, 'prototype defines its case data map');
const cases = vm.runInNewContext(`(${caseMapText.slice(0, -1)})`);
const caseKeys = Object.keys(cases);
const tabKeys = [...html.matchAll(/class="case-tab"[^>]*data-case="([^"]+)"/g)].map((match) => match[1]);
assert.deepEqual(tabKeys, caseKeys, 'case tabs and case data use the same keys in the same order');
assert.equal(new Set(tabKeys).size, tabKeys.length, 'case keys are unique');

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, 'HTML IDs are unique');
const references = [...html.matchAll(/\b(?:aria-labelledby|aria-controls|href)="([#A-Za-z0-9_-]+)"/g)];
for (const [, ref] of references) {
  if (ref.startsWith('#')) assert.ok(ids.includes(ref.slice(1)), `fragment link #${ref.slice(1)} has a target`);
  else if (ref.startsWith('tab-') || ref === 'case-panel') assert.ok(ids.includes(ref), `ARIA reference ${ref} has a target`);
}
for (const match of html.matchAll(/<button\b[^>]*\brole="tab"[^>]*>/g)) {
  const tag = match[0];
  const id = tag.match(/\bid="([^"]+)"/)?.[1];
  assert.ok(id, 'each case tab has an ID');
  assert.match(tag, /\baria-controls="case-panel"/, `${id} controls the case panel`);
  assert.equal(cases[tag.match(/data-case="([^"]+)"/)?.[1]]?.tab, id, `${id} is associated with its case data`);
}

assert.match(html, /<div\s+class="case-tabs"[^>]*role="tablist"/, 'case tabs have a tablist');
assert.match(html, /id="case-panel"[^>]*role="tabpanel"/, 'the case panel has a tabpanel role');
assert.match(script, /ArrowLeft[\s\S]*ArrowRight[\s\S]*Home[\s\S]*End/, 'case tabs support arrow and boundary-key navigation');

const casePanel = html.match(/<article\b[^>]*\bid="case-panel"[^>]*>([\s\S]*?)<\/article>/)?.[0];
assert.ok(casePanel, 'case panel exists');
for (const id of ['case-kicker', 'case-title', 'case-desc', 'case-mechanism', 'case-question', 'case-limit', 'visual-word', 'visual-stamp', 'visual-caption']) {
  assert.match(casePanel, new RegExp(`\\bid="${id}"`), `case panel contains ${id}`);
}
for (const field of ['kicker', 'title', 'desc', 'mechanism', 'question', 'limit', 'word', 'stamp', 'caption', 'tone']) {
  for (const key of caseKeys) assert.ok(cases[key][field], `${key} defines ${field}`);
}
assert.match(script, /document\.getElementById\('case-(?:kicker|title|desc|mechanism|question|limit)'\)\.textContent\s*=\s*c\./, 'case activation fills the text fields');
assert.match(script, /case-visual'\)\.style\.backgroundColor\s*=\s*c\.tone/, 'case activation applies its visual tone');
assert.match(html, /id="case-announcement"[^>]*aria-live="polite"/, 'case changes are announced to assistive technology');
assert.match(html, /\.case-tab:focus-visible[^}]*outline:/, 'case tabs have a visible keyboard focus style');
assert.match(html, /@media\(forced-colors:active\)/, 'forced-colors mode has dedicated focus and selection styling');
assert.match(html, /prefers-reduced-motion:reduce/, 'reduced-motion preferences are respected');
assert.match(html, /\.skip:focus/, 'skip link is visibly revealed on focus');
assert.match(html, /\.case-tab\[aria-selected="true"\]/, 'selected case tab has a visible selected state');
assert.match(html, /<nav aria-label="Main navigation">/, 'primary navigation has an accessible name');

for (const tag of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
  assert.match(tag[0], /\brel="[^"]*noreferrer[^"]*"/, 'new-tab links suppress referrer data');
}

console.log(`PASS: script syntax; ${caseKeys.length} case tabs and data entries; unique IDs; tab semantics; keyboard and screen-reader hooks; focus, forced-colors, and reduced-motion styles; external-link referrer safeguards.`); 
