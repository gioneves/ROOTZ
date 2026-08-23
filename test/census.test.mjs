import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extractPrototypeMethods, census, ambiguousNames } from '../lib/census.mjs';

const fx = fileURLToPath(new URL('./fixtures/', import.meta.url));
const bundleSrc = readFileSync(fx + 'bundle.js', 'utf8');

test('extractPrototypeMethods: declares foo, bar, _internal, _helper', () => {
  const names = extractPrototypeMethods(bundleSrc);
  assert.deepEqual(names.sort(), ['_helper', '_internal', 'bar', 'foo']);
});

test('census: used vs mentioned-nowhere', () => {
  const c = census(bundleSrc, 'the app calls foo and mentions bar');
  assert.equal(c.total, 4);
  assert.equal(c.private, 2);
  assert.equal(c.public, 2);
  assert.equal(c.publicUsed, 2, 'foo + bar mentioned in the corpus');
  assert.equal(c.publicUnseen, 0);
  assert.equal(c.pctPublicUsed, 100);
});

test('census: the haystack appears when a public method is unseen', () => {
  const c = census(bundleSrc, 'the app only calls foo');
  assert.equal(c.publicUsed, 1);
  assert.equal(c.publicUnseen, 1, 'bar is declared and never mentioned');
  assert.deepEqual(c.unseen, ['bar']);
  assert.equal(c.pctPublicUnseen, 50);
});

test('ambiguousNames: the used-count carries its own error bar', () => {
  // `on` is short; `add` is a substring of `addSelf`
  const names = ['on', 'add', 'addSelf', 'calculateTransform'];
  assert.deepEqual(ambiguousNames(names).sort(), ['add', 'on']);
  assert.deepEqual(ambiguousNames(['calculateTransform', 'addSelf']), []);
});

test('census: reports corpusBytes — a census without its corpus is not a number', () => {
  const c = census(bundleSrc, 'the app calls foo');
  assert.equal(c.corpusBytes, 'the app calls foo'.length);
});
