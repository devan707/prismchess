import { beforeEach, expect, test } from 'bun:test';
import { hasPlayedQuest } from '@/quests/quests';
import { playedRealms } from '@/quests/realms';
import { pick, type Entry } from '@/lib/home-feed';

const saved = new Map<string, string>();
beforeEach(() => {
  saved.clear();
  Object.assign(globalThis, { localStorage: { getItem: (key: string) => saved.get(key) ?? null } });
});

test('Dark Prism only enters Your games after a move or win, not merely opening it', () => {
  saved.set('pc:quest:the-escape', JSON.stringify({ past: [] }));
  expect(hasPlayedQuest('the-escape')).toBe(false);
  expect(playedRealms({ won: {}, begun: [], played: [] })).toEqual([]);
  saved.set('pc:quest:the-escape', JSON.stringify({ past: [{}], over: false }));
  expect(hasPlayedQuest('the-escape')).toBe(true);
  expect(playedRealms({ won: {}, begun: [], played: ['the-escape'] }).map((r) => r.id)).toEqual(['dark-prism']);
});

test('Dark Prism stays in Your games after a completed attempt and with account wins', () => {
  saved.set('pc:quest:the-escape', JSON.stringify({ past: [{}], over: true }));
  expect(hasPlayedQuest('the-escape')).toBe(true);
  expect(playedRealms({ won: { 'the-road': ['easy'] }, begun: [] }).map((r) => r.id)).toEqual(['dark-prism']);
  expect(playedRealms({ won: {}, begun: ['the-courtyard'] }).map((r) => r.id)).toEqual(['dark-prism']);
});

test('Dark Prism is included in All, search and Signature without becoming a player-made new game', () => {
  const entries: Entry[] = [{ kind: 'dark-prism', id: 'dark-prism' }];
  expect(pick(entries, undefined, '')).toEqual(entries);
  expect(pick(entries, undefined, 'dark prism')).toEqual(entries);
  expect(pick(entries, 'signature', '')).toEqual(entries);
  expect(pick(entries, 'new', '')).toEqual([]);
});
