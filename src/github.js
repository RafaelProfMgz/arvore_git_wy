import { REPOSITORY_LIMIT } from './score.js';

const USERNAME_PATTERN = /^(?!.*--)[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
};

export class GitHubRequestError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'GitHubRequestError';
    this.code = code;
  }
}

export function normalizeUsername(value) {
  const username = value.trim().replace(/^@/, '');
  if (!USERNAME_PATTERN.test(username)) {
    throw new GitHubRequestError('Digite um usuário válido do GitHub.', 'invalid-username');
  }
  return username;
}

export function collectRecentActivity(eventPages) {
  const byRepository = new Map();
  const events = eventPages.flat();

  events.forEach((event) => {
    const repositoryName = event.repo?.name?.toLowerCase();
    if (!repositoryName) return;
    if (!byRepository.has(repositoryName)) {
      byRepository.set(repositoryName, { recentCommits: 0, pullRequests: new Set() });
    }
    const activity = byRepository.get(repositoryName);

    if (event.type === 'PushEvent') {
      const commits = event.payload?.distinct_size
        ?? event.payload?.commits?.length
        ?? event.payload?.size
        ?? 0;
      activity.recentCommits += Number.isFinite(commits) ? commits : 0;
    }

    if (event.type === 'PullRequestEvent' || event.type === 'PullRequestReviewEvent' || event.type === 'PullRequestReviewCommentEvent') {
      const pullRequest = event.payload?.pull_request?.number ?? event.payload?.number;
      if (pullRequest) activity.pullRequests.add(pullRequest);
    }
  });

  return byRepository;
}

async function fetchRecentActivity(username, signal) {
  const pages = await Promise.all([1].map(async (page) => {
    const endpoint = new URL(`https://api.github.com/users/${encodeURIComponent(username)}/events/public`);
    endpoint.searchParams.set('per_page', '100');
    endpoint.searchParams.set('page', String(page));
    const response = await fetch(endpoint, { signal, headers: API_HEADERS });
    if (!response.ok) return { events: [], complete: false };
    const events = await response.json();
    return { events: Array.isArray(events) ? events : [], complete: true };
  }));

  return {
    activity: collectRecentActivity(pages.map(({ events }) => events)),
    complete: pages.every(({ complete }) => complete),
  };
}

export async function fetchRepositories(value, { signal } = {}) {
  const username = normalizeUsername(value);
  const endpoint = new URL(`https://api.github.com/users/${encodeURIComponent(username)}/repos`);
  endpoint.searchParams.set('per_page', String(REPOSITORY_LIMIT));
  endpoint.searchParams.set('sort', 'updated');
  endpoint.searchParams.set('direction', 'desc');
  endpoint.searchParams.set('type', 'owner');

  const [response, recentActivity] = await Promise.all([
    fetch(endpoint, { signal, headers: API_HEADERS }),
    fetchRecentActivity(username, signal),
  ]);

  if (response.status === 404) {
    throw new GitHubRequestError('Esse usuário não foi encontrado no GitHub.', 'not-found');
  }
  if (response.status === 403 || response.status === 429) {
    throw new GitHubRequestError('O limite público do GitHub foi atingido. Tente novamente mais tarde.', 'rate-limit');
  }
  if (!response.ok) {
    throw new GitHubRequestError('O GitHub não respondeu como esperado. Tente novamente.', 'request-failed');
  }

  const repositories = await response.json();
  if (!Array.isArray(repositories)) {
    throw new GitHubRequestError('A resposta do GitHub não trouxe uma lista de repositórios.', 'invalid-response');
  }

  const enrichedRepositories = repositories.map((repository) => {
    const activity = recentActivity.activity.get(repository.full_name.toLowerCase());
    return {
      ...repository,
      recent_commits: activity?.recentCommits ?? 0,
      recent_pull_requests: activity?.pullRequests.size ?? 0,
    };
  });

  return {
    username,
    repositories: enrichedRepositories,
    recentActivityComplete: recentActivity.complete,
  };
}
