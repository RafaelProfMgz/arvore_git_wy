export const REPOSITORY_LIMIT = 100;

export const TIERS = [
  { min: 80, id: 'snowflake', label: 'Floco de neve', model: '/assets/models/holiday/snowflake-a.glb' },
  { min: 60, id: 'present', label: 'Presente', model: '/assets/models/holiday/present-a-cube.glb' },
  { min: 40, id: 'candy', label: 'Bengala', model: '/assets/models/holiday/candy-cane-red.glb' },
  { min: 20, id: 'stocking', label: 'Meia', model: '/assets/models/holiday/sock-green.glb' },
  { min: 0, id: 'gingerbread', label: 'Biscoito', model: '/assets/models/holiday/gingerbread-man.glb' },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function activityPoints(pushedAt, now = Date.now()) {
  const pushed = new Date(pushedAt).getTime();
  if (!Number.isFinite(pushed)) return 0;
  const days = Math.max(0, (now - pushed) / 86_400_000);
  if (days <= 30) return 20;
  if (days <= 90) return 16;
  if (days <= 180) return 12;
  if (days <= 365) return 8;
  if (days <= 730) return 4;
  return 0;
}

export function tierForScore(score) {
  return TIERS.find((tier) => score >= tier.min) ?? TIERS.at(-1);
}

export function scoreRepository(repository, now = Date.now()) {
  const parts = {
    stars: Math.round(clamp(Math.log2((repository.stargazers_count ?? 0) + 1) * 4, 0, 20)),
    forks: Math.round(clamp(Math.log2((repository.forks_count ?? 0) + 1) * 2.5, 0, 10)),
    commits: Math.round(clamp(Math.log2((repository.recent_commits ?? 0) + 1) * 3.75, 0, 15)),
    pullRequests: Math.round(clamp(Math.log2((repository.recent_pull_requests ?? 0) + 1) * 3.35, 0, 10)),
    activity: Math.round(activityPoints(repository.pushed_at, now) * 0.75),
    description: repository.description?.trim() ? 8 : 0,
    license: repository.license ? 8 : 0,
    topics: clamp(repository.topics?.length ?? 0, 0, 6),
    homepage: repository.homepage?.trim() ? 4 : 0,
    language: repository.language ? 4 : 0,
  };

  const score = clamp(Object.values(parts).reduce((sum, value) => sum + value, 0), 0, 100);
  return {
    ...repository,
    score,
    scoreParts: parts,
    tier: tierForScore(score),
  };
}

export function scoreRepositories(repositories, now = Date.now()) {
  return repositories
    .filter((repository) => !repository.archived)
    .slice(0, REPOSITORY_LIMIT)
    .map((repository) => scoreRepository(repository, now))
    .sort((a, b) => b.score - a.score || b.stargazers_count - a.stargazers_count || a.name.localeCompare(b.name));
}
