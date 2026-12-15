import { mountWinter } from './winter.js';
import { profileFacts, setupSharing } from './share.js';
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
const results = document.querySelector('#arvore');
const result = document.querySelector('[data-result]');
const create = document.querySelector('[data-create]');
const owner = result.querySelector('[data-owner]');
const back = document.querySelector('[data-back]');
const repoCount = document.querySelector('[data-repo-count]');
const topScore = document.querySelector('[data-top-score]');
const userLabel = document.querySelector('[data-user-label]');

mountWinter();
let currentUser = '';
let currentRepositories = [];
let selectedRepository = null;

const treeReady = createRepositoryTree({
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
    scene.dataset.ready = 'false';
  },
});

let tree;
treeReady.then((ready) => {
  tree = ready;
  setupSharing(tree, () => ({ username: currentUser, repositories: currentRepositories }));
});

function formatNumber(value) {
  return new Intl.NumberFormat('pt-BR', { notation: value > 9_999 ? 'compact' : 'standard' }).format(
    value ?? 0,
  );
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
  submitButton.querySelector('[data-button-label]').textContent = loading
    ? 'Montando a árvore…'
    : 'Criar minha árvore';
}

function renderRepositoryList() {
  repositoryList.replaceChildren();
  currentRepositories.forEach((repository) => {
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
  titleGroup.append(element('p', 't-label muted', repository.tier.label), element('h3', '', repository.name));
  const score = element('strong', 'repo-detail__score', String(repository.score));
  score.setAttribute('aria-label', `${repository.score} de 100 pontos`);
  head.append(titleGroup, score);

  const description = element(
    'p',
    'repo-detail__description',
    repository.description || 'Este repositório não tem descrição pública.',
  );
  const facts = element('div', 'repo-detail__facts');
  facts.append(
    element(
      'span',
      '',
      `${formatNumber(repository.stargazers_count)} ${repository.stargazers_count === 1 ? 'estrela' : 'estrelas'}`,
    ),
    element(
      'span',
      '',
      `${formatNumber(repository.forks_count)} ${repository.forks_count === 1 ? 'fork' : 'forks'}`,
    ),
    element(
      'span',
      '',
      `${formatNumber(repository.recent_commits)} ${repository.recent_commits === 1 ? 'commit recente' : 'commits recentes'}`,
    ),
    element(
      'span',
      '',
      `${formatNumber(repository.recent_pull_requests)} ${repository.recent_pull_requests === 1 ? 'PR recente' : 'PRs recentes'}`,
    ),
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
  for (const button of repositoryList.children) {
    const active = button.dataset.repositoryId === String(repository.id);
    button.setAttribute('aria-pressed', String(active));
    if (active && fromTree) repositoryList.scrollTop = button.offsetTop - button.offsetHeight;
  }
  repositoryDetail.scrollTop = 0;
  renderRepositoryDetail(repository);
  updateSelectionPanel(repository);
  if (!fromTree) tree.selectRepository(repository);
}

function updateSummary(username) {
  repoCount.textContent =
    currentRepositories.length === 1 ? '1 repositório' : `${currentRepositories.length} repositórios`;
  topScore.textContent = currentRepositories.length ? String(currentRepositories[0].score) : '0';
  userLabel.textContent = `@${username}`;
  appSummary.textContent = 'Escolha um projeto para ver de onde vieram os pontos.';
  owner.textContent = '@' + username;
  result.querySelector('[data-facts]').textContent = profileFacts(currentRepositories);
}

function setProfile(username) {
  currentUser = username;
  create.hidden = Boolean(username);
  result.hidden = results.hidden = !username;
  back.textContent = username ? 'Voltar à árvore' : 'Criar minha árvore';
  const url = new URL(location.href);
  if (username) url.searchParams.set('user', username);
  else url.searchParams.delete('user');
  url.hash = '';
  history.replaceState(null, '', url);
  window.scrollTo(0, 0);
}

async function buildTree(rawUsername, fromLink = false) {
  if (submitButton.disabled) return;
  setFieldError();
  setLoading(true);
  formStatus.textContent = '';
  try {
    const [{ username, repositories, recentActivityComplete }] = await Promise.all([
      fetchRepositories(rawUsername),
      treeReady,
    ]);
    currentRepositories = scoreRepositories(repositories);
    if (!currentRepositories.length) {
      throw new GitHubRequestError(
        'Esse usuário não tem repositórios públicos ativos para decorar.',
        'empty',
      );
    }

    selectedRepository = currentRepositories[0];
    tree.setRepositories(currentRepositories);
    renderRepositoryList();
    renderRepositoryDetail(selectedRepository);
    updateSummary(username);
    setProfile(username);
    if (!fromLink) result.querySelector('button').focus({ preventScroll: true });
    if (!recentActivityComplete) formStatus.textContent = 'Parte da atividade recente ficou de fora.';
    if (scene.dataset.ready === 'false')
      formStatus.textContent += ' Prévia estática. A pontuação está disponível abaixo.';
  } catch (error) {
    setFieldError(
      error instanceof GitHubRequestError
        ? error.message
        : 'Não foi possível montar a árvore. Verifique sua conexão e tente novamente.',
    );
  } finally {
    setLoading(false);
    if (!currentUser) input.focus();
  }
}

selectionPanel.querySelector('button').onclick = () => {
  updateSelectionPanel(null);
  tree.selectRepository(null);
};

document.querySelector('[data-reset]').onclick = () => {
  tree.setRepositories([]);
  updateSelectionPanel(null);
  currentRepositories = [];
  selectedRepository = null;
  formStatus.textContent = '';
  setProfile('');
  form.reset();
  input.focus({ preventScroll: true });
};

input.addEventListener('input', () => setFieldError());
form.addEventListener('submit', (event) => {
  event.preventDefault();
  buildTree(input.value);
});

const initialUser = new URL(location.href).searchParams.get('user');
if (initialUser) {
  input.value = initialUser;
  buildTree(initialUser, true);
}
