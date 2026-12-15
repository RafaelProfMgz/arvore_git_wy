import test from 'node:test';
import assert from 'node:assert/strict';
import { treeLink, profileFacts } from '../src/share.js';

test('a shared link opens at the top and contains only the displayed username', () => {
  const page = 'https://repoel.test/natal/?user=old&source=other#arvore';
  assert.equal(treeLink(page, 'new-user'), 'https://repoel.test/natal/?user=new-user');
  assert.equal(treeLink(page, ''), 'https://repoel.test/natal/');
});

test('the card shows totals for the supplied repositories and handles singulars', () => {
  assert.equal(profileFacts([{ stargazers_count: 1 }]), '1 repositório  ·  1 estrela');
  assert.equal(
    profileFacts([{ stargazers_count: 1001 }, { stargazers_count: 3 }]),
    '2 repositórios  ·  1.004 estrelas',
  );
});
