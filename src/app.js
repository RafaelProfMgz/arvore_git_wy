import { fetchRepositories, GitHubRequestError } from './github.js';
import { scoreRepositories } from './score.js';
import { createRepositoryTree } from './tree.js';

const form = document.querySelector('[data-github-form]');
const input = document.querySelector('#github-user');
const fieldError = document.querySelector('#github-user-error');
const formStatus = document.querySelector('[data-form-status]');
const submitButton = form.querySelector('button[type="submit"]');
const scene = document.querySelector('[data-tree-scene]');
const pauseButton = document.querySelector('[data-tree-pause]');
const selectionPanel = document.querySelector('[data-tree-selection]');
const selectionName = selectionPanel.querySelector('[data-selection-name]');
const selectionMeta = selectionPanel.querySelector('[data-selection-meta]');
const treeTooltip = document.querySelector('[data-tree-tooltip]');
const repositoryList = document.querySelector('[data-repository-list]');
const repositoryDetail = document.querySelector('[data-repository-detail]');
const appSummary = document.querySelector('[data-app-summary]');
const resultsHeading = document.querySelector('#arvore-h');
const repoCount = document.querySelector('[data-repo-count]');
const topScore = document.querySelector('[data-top-score]');
const userLabel = document.querySelector('[data-user-label]');

let activeRequest = null;
let currentRepositories = [];
let selectedRepository = null;

const tree = await createRepositoryTree({
  container: scene,
  pauseButton,
  tooltip: treeTooltip,
  onSelect(repository) {
    selectRepository(repository, { fromTree: true });
  },
  onReady() {
    scene.dataset.ready = 'true';
  },
  onError() {
    formStatus.textContent = 'A prévia 3D não abriu neste navegador. A análise dos repositórios continua disponível.';
  },
});

function formatNumber(value) {
  return new Intl.NumberFormat('pt-BR', { notation: value > 9_999 ? 'compact' : 'standard' }).format(value ?? 0);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setFieldError(message = '') {
  fieldError.textContent = message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

function setLoading(loading) {
  form.setAttribute('aria-busy', String(loading));
  input.disabled = loading;
  submitButton.disabled = loading;
  submitButton.querySelector('[data-button-label]').textContent = loading ? 'Lendo repositórios' : 'Montar minha árvore';
}

function renderEmptyState() {
  repositoryList.replaceChildren();
  const empty = element('div', 'repo-empty');
  empty.append(
    element('p', 'repo-empty__title', 'A árvore começa pelo usuário.'),
    element('p', 'repo-empty__text', 'Digite um nome do GitHub acima. A lista e a ficha de pontuação aparecem aqui.'),
  );
  repositoryList.append(empty);

  repositoryDetail.replaceChildren();
  const intro = element('div', 'repo-detail__empty');
  intro.append(
    element('p', 't-label muted', 'Pontuação aberta'),
    element('h3', '', 'O cálculo usa dez sinais públicos'),
    element('p', '', 'Estrelas, forks, commits, PRs, atividade e metadados somam até 100 pontos.'),
  );
  repositoryDetail.append(intro);
}

function renderRepositoryList() {
  repositoryList.replaceChildren();
  const visibleRepositories = currentRepositories.slice(0, 9);
  visibleRepositories.forEach((repository) => {
    const button = element('button', 'repo-row');
    button.type = 'button';
    button.dataset.repositoryId = String(repository.id);
    button.setAttribute('aria-pressed', String(repository.id === selectedRepository?.id));

    const title = element('span', 'repo-row__title', repository.name);
    const language = element('span', 'repo-row__language', repository.language || 'Sem linguagem');
    const score = element('strong', 'repo-row__score', String(repository.score));
    const tier = element('span', 'repo-row__tier', repository.tier.label);
    button.append(title, language, score, tier);
    button.addEventListener('click', () => selectRepository(repository));
    repositoryList.append(button);
  });

  if (currentRepositories.length > visibleRepositories.length) {
    const remaining = element('p', 'repo-list__remaining', `Mais ${currentRepositories.length - visibleRepositories.length} repositórios estão na árvore 3D.`);
    repositoryList.append(remaining);
  }
}

const partLabels = {
  stars: 'Estrelas',
  forks: 'Forks',
  commits: 'Commits recentes',
  pullRequests: 'PRs recentes',
  activity: 'Atividade',
  description: 'Descrição',
  license: 'Licença',
  topics: 'Tópicos',
  homepage: 'Site',
  language: 'Linguagem',
};

const partMaximums = {
  stars: 20,
  forks: 10,
  commits: 15,
  pullRequests: 10,
  activity: 15,
  description: 8,
  license: 8,
  topics: 6,
  homepage: 4,
  language: 4,
};

function renderRepositoryDetail(repository) {
  repositoryDetail.replaceChildren();

  const head = element('div', 'repo-detail__head');
  const titleGroup = element('div', 'stack-2');
  titleGroup.append(
    element('p', 't-label muted', repository.tier.label),
    element('h3', '', repository.name),
  );
  const score = element('strong', 'repo-detail__score', String(repository.score));
  score.setAttribute('aria-label', `${repository.score} de 100 pontos`);
  head.append(titleGroup, score);

  const description = element('p', 'repo-detail__description', repository.description || 'Este repositório não tem descrição pública.');
  const facts = element('div', 'repo-detail__facts');
  facts.append(
    element('span', '', `${formatNumber(repository.stargazers_count)} estrelas`),
    element('span', '', `${formatNumber(repository.forks_count)} forks`),
    element('span', '', `${formatNumber(repository.recent_commits)} commits recentes`),
    element('span', '', `${formatNumber(repository.recent_pull_requests)} PRs recentes`),
  );

  const breakdown = element('dl', 'score-breakdown');
  Object.entries(repository.scoreParts).forEach(([key, value]) => {
    const row = element('div', 'score-breakdown__row');
    const term = element('dt', '', partLabels[key]);
    const meter = element('span', 'score-breakdown__meter');
    const fill = element('i', 'score-breakdown__fill');
    fill.style.setProperty('--score-fill', `${(value / partMaximums[key]) * 100}%`);
    meter.append(fill);
    const points = element('dd', '', `${value}/${partMaximums[key]}`);
    row.append(term, meter, points);
    breakdown.append(row);
  });

  const link = element('a', 'btn btn--secondary repo-detail__link', 'Abrir no GitHub');
  link.href = repository.html_url;
  link.target = '_blank';
  link.rel = 'noreferrer';

  repositoryDetail.append(head, description, facts, breakdown, link);
}

function updateSelectionPanel(repository) {
  if (!repository) {
    selectionPanel.hidden = true;
    return;
  }
  selectionName.textContent = repository.name;
  selectionMeta.textContent = `${repository.score} pontos · ${repository.tier.label}`;
  selectionPanel.hidden = false;
}

function selectRepository(repository, { fromTree = false } = {}) {
  selectedRepository = repository;
  renderRepositoryList();
  renderRepositoryDetail(repository);
  updateSelectionPanel(repository);
  if (!fromTree) tree.selectRepository(repository);
}

function updateSummary(username) {
  repoCount.textContent = String(currentRepositories.length);
  topScore.textContent = currentRepositories.length ? String(currentRepositories[0].score) : '0';
  userLabel.textContent = `@${username}`;
  appSummary.textContent = `${currentRepositories.length} repositórios ativos de @${username}, ordenados pela pontuação.`;
}

async function buildTree(rawUsername, { updateUrl = true, moveToResults = true } = {}) {
  activeRequest?.abort();
  activeRequest = new AbortController();
  setFieldError();
  setLoading(true);
  formStatus.textContent = 'Lendo dados públicos do GitHub.';

  try {
    const { username, repositories, recentActivityComplete } = await fetchRepositories(rawUsername, { signal: activeRequest.signal });
    currentRepositories = scoreRepositories(repositories);
    if (!currentRepositories.length) {
      throw new GitHubRequestError('Esse usuário não tem repositórios públicos ativos para decorar.', 'empty');
    }

    selectedRepository = currentRepositories[0];
    tree.setRepositories(currentRepositories);
    tree.selectRepository(selectedRepository);
    renderRepositoryList();
    renderRepositoryDetail(selectedRepository);
    updateSelectionPanel(selectedRepository);
    updateSummary(username);
    formStatus.textContent = recentActivityComplete
      ? `Árvore montada com ${currentRepositories.length} repositórios públicos.`
      : `Árvore montada com ${currentRepositories.length} repositórios. A atividade recente veio incompleta do GitHub.`;

    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('user', username);
      history.replaceState({}, '', url);
    }
    if (moveToResults) {
      document.querySelector('#arvore').scrollIntoView({ block: 'start', behavior: 'auto' });
      resultsHeading.focus({ preventScroll: true });
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    const message = error instanceof GitHubRequestError
      ? error.message
      : 'Não foi possível montar a árvore. Verifique sua conexão e tente novamente.';
    setFieldError(message);
    formStatus.textContent = message;
    input.focus();
  } finally {
    setLoading(false);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  buildTree(input.value);
});

renderEmptyState();
const initialUser = new URL(window.location.href).searchParams.get('user');
if (initialUser) {
  input.value = initialUser;
  buildTree(initialUser, { updateUrl: false, moveToResults: false });
}
