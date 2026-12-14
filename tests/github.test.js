import test from 'node:test';
import assert from 'node:assert/strict';
import { collectRecentActivity, normalizeUsername } from '../src/github.js';

test('normalizes an optional at sign in a GitHub username', () => {
  assert.equal(normalizeUsername(' @RafaelProfMgz '), 'RafaelProfMgz');
});

test('counts recent commits and unique pull requests by repository', () => {
  const activity = collectRecentActivity([[
    {
      type: 'PushEvent',
      repo: { name: 'RafaelProfMgz/portkyu' },
      payload: { distinct_size: 4 },
    },
    {
      type: 'PushEvent',
      repo: { name: 'RafaelProfMgz/portkyu' },
      payload: { commits: [{}, {}] },
    },
    {
      type: 'PullRequestEvent',
      repo: { name: 'RafaelProfMgz/portkyu' },
      payload: { pull_request: { number: 12 } },
    },
    {
      type: 'PullRequestReviewEvent',
      repo: { name: 'RafaelProfMgz/portkyu' },
      payload: { pull_request: { number: 12 } },
    },
    {
      type: 'PullRequestEvent',
      repo: { name: 'RafaelProfMgz/portkyu' },
      payload: { pull_request: { number: 18 } },
    },
  ]]);

  const portkyu = activity.get('rafaelprofmgz/portkyu');
  assert.equal(portkyu.recentCommits, 6);
  assert.equal(portkyu.pullRequests.size, 2);
});
