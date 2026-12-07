import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codexResetCredits } from '../mods/remaining/normalize.mjs';
import { resetCredits, resetCreditLines, resetCreditSummary, resetCreditTone } from '../mods/remaining/presentation.mjs';

const credit = (status, expiresAt) => ({ id: 'RateLimitResetCredit_private', resetType: 'codexRateLimits', status, expiresAt, title: 'Full reset', description: 'private text' });

test('Codex reset credits keep available expiry times only, earliest first', () => {
  const rows = codexResetCredits({ rateLimitResetCredits: { availableCount: 2, credits: [credit('available', 2000), credit('used', 500), credit('available', 1000), credit('available', null)] } });
  assert.deepEqual(rows, [{ expiresAt: 1000000 }, { expiresAt: 2000000 }, { expiresAt: null }]);
  assert.equal(JSON.stringify(rows).includes('private'), false);
});
test('missing credit data stays unknown, and a bare count has no expiry', () => {
  assert.equal(codexResetCredits({}), null);
  assert.equal(codexResetCredits({ rateLimitResetCredits: 'bad' }), null);
  assert.deepEqual(codexResetCredits({ rateLimitResetCredits: { availableCount: 0, credits: [] } }), []);
  assert.deepEqual(codexResetCredits({ rateLimitResetCredits: { availableCount: 2 } }), [{ expiresAt: null }, { expiresAt: null }]);
  assert.equal(codexResetCredits({ rateLimitResetCredits: { credits: Array.from({ length: 30 }, () => credit('available', 9)) } }).length, 20);
});
test('expired credits disappear, and the hover text lists each expiry', () => {
  const now = new Date(2026, 0, 10, 12, 0).getTime();
  const account = { resetCredits: [{ expiresAt: now - 1 }, { expiresAt: new Date(2026, 0, 11, 9, 5).getTime() }, { expiresAt: new Date(2026, 1, 3, 18, 30).getTime() }, { expiresAt: null }] };
  assert.equal(resetCredits(account, now).length, 3);
  assert.deepEqual(resetCreditLines(account, now), ['3 limit resets available', 'Use by 1/11 09:05', 'Use by 2/3 18:30', 'Expiry time unavailable']);
  assert.deepEqual(resetCreditLines({ resetCredits: [{ expiresAt: now + 5 }] }, now), ['1 limit reset available', 'Use by 1/10 12:00']);
  assert.equal(resetCreditSummary(account, now), '3 limit resets · use by 1/11 09:05, 2/3 18:30');
  assert.equal(resetCreditSummary({ resetCredits: [{ expiresAt: null }] }, now), '1 limit reset');
  assert.equal(resetCreditSummary({}, now), null);
  for (const value of [null, {}, { resetCredits: null }, { resetCredits: 'bad' }, { resetCredits: [null] }]) assert.deepEqual(resetCreditLines(value, now), []);
});
test('only an expiry inside 7 days gets the exhausted tone', () => {
  const now = 1000000000000;
  assert.equal(resetCreditTone({ resetCredits: [{ expiresAt: now + 7 * 86400000 }] }, now), 'blocked');
  assert.equal(resetCreditTone({ resetCredits: [{ expiresAt: now + 7 * 86400000 + 1 }] }, now), null);
  assert.equal(resetCreditTone({ resetCredits: [{ expiresAt: now + 3600000 }, { expiresAt: now + 30 * 86400000 }] }, now), 'blocked');
  assert.equal(resetCreditTone({ resetCredits: [{ expiresAt: null }] }, now), null);
});
