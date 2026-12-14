import test from 'node:test';
import assert from 'node:assert/strict';
import { activityPoints, scoreRepositories, scoreRepository, tierForScore } from '../src/score.js';

const NOW = Date.UTC(2026, 11, 14);
const repository = (overrides = {}) => ({
  name: 'repo',
  stargazers_count: 0,
  forks_count: 0,
  pushed_at: '2026-12-14T00:00:00Z',
  description: null,
  license: null,
  topics: [],
  homepage: null,
  language: null,
  recent_commits: 0,
  recent_pull_requests: 0,
  archived: false,
  ...overrides,
});

test('activity points decay through the documented bands', () => {
  assert.equal(activityPoints('2026-12-01T00:00:00Z', NOW), 20);
  assert.equal(activityPoints('2026-10-01T00:00:00Z', NOW), 16);
  assert.equal(activityPoints('2025-01-01T00:00:00Z', NOW), 4);
  assert.equal(activityPoints('not-a-date', NOW), 0);
});

test('a complete, active repository reaches the maximum score', () => {
  const result = scoreRepository(repository({
    stargazers_count: 100,
    forks_count: 100,
    description: 'Documented',
    license: { spdx_id: 'MIT' },
    topics: ['a', 'b', 'c', 'd', 'e', 'f'],
    homepage: 'https://project.invalid',
    language: 'TypeScript',
    recent_commits: 15,
    recent_pull_requests: 7,
  }), NOW);

  assert.equal(result.score, 100);
  assert.equal(result.tier.id, 'snowflake');
});

test('commit and pull request activity contributes to the score', () => {
  const withoutActivity = scoreRepository(repository(), NOW);
  const withActivity = scoreRepository(repository({ recent_commits: 15, recent_pull_requests: 7 }), NOW);

  assert.equal(withActivity.score - withoutActivity.score, 25);
  assert.equal(withActivity.scoreParts.commits, 15);
  assert.equal(withActivity.scoreParts.pullRequests, 10);
});

test('tier thresholds map to distinct ornaments', () => {
  assert.equal(tierForScore(80).id, 'snowflake');
  assert.equal(tierForScore(60).id, 'present');
  assert.equal(tierForScore(40).id, 'candy');
  assert.equal(tierForScore(20).id, 'stocking');
  assert.equal(tierForScore(19).id, 'gingerbread');
});

test('archived repositories are removed and results are score ordered', () => {
  const results = scoreRepositories([
    repository({ name: 'archived', archived: true, stargazers_count: 100 }),
    repository({ name: 'small' }),
    repository({ name: 'large', stargazers_count: 31, forks_count: 7 }),
  ], NOW);

  assert.deepEqual(results.map(({ name }) => name), ['large', 'small']);
});
