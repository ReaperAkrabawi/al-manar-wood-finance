import assert from 'node:assert/strict';
import test from 'node:test';

import colorTokens from '../constants/colors';
import { normalizeHex, withAlpha } from './color';
import { deriveTheme, resolveBackground } from './theme';

test('normalizes hex', () => {
  assert.equal(normalizeHex('#abc'), '#AABBCC');
  assert.equal(normalizeHex('F4F6F8'), '#F4F6F8');
});

test('withAlpha returns rgba', () => {
  assert.equal(withAlpha('#FF0000', 0.5), 'rgba(255, 0, 0, 0.5)');
});

test('resolves preset backgrounds for dark mode', () => {
  const bg = resolveBackground('ocean', undefined, '#000', true);
  assert.equal(bg, '#0A1628');
});

test('resolves preset backgrounds for light mode', () => {
  const bg = resolveBackground('ocean', undefined, '#000', false);
  assert.equal(bg, '#E8F4FC');
});

test('derives readable card from custom background in dark mode', () => {
  const theme = deriveTheme(colorTokens.dark, '#0A1628', true);
  assert.ok(theme.card);
  assert.equal(theme.background, '#0A1628');
  assert.equal(theme.foreground, '#FFFFFF');
});

test('derives readable card from custom background in light mode', () => {
  const theme = deriveTheme(colorTokens.light, '#E8F4FC', false);
  assert.ok(theme.card);
  assert.equal(theme.background, '#E8F4FC');
  assert.equal(theme.foreground, '#0F172A');
});
