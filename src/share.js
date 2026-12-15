import { paintWinter } from './winter.js';

export function treeLink(page, username) {
  const url = new URL(page);
  url.hash = '';
  url.search = '';
  if (username) url.searchParams.set('user', username);
  return url.href;
}

export function profileFacts(repositories) {
  const count = repositories.length;
  const stars = repositories.reduce((sum, repo) => sum + (repo.stargazers_count ?? 0), 0);
  return `${count} ${count === 1 ? 'repositório' : 'repositórios'}  ·  ${stars.toLocaleString('pt-BR')} ${stars === 1 ? 'estrela' : 'estrelas'}`;
}

const phrases = [
  'E a sua árvore, como ficou?',
  'Só mais um commit e eu vou dormir.',
  'Que só o pisca-pisca dê problema.',
  'Querido Noel, eu juro que testei.',
  'Hoje só faço deploy de presente.',
];

async function createCard(canvas, image, username, repositories, phrase) {
  await Promise.all([document.fonts.ready, document.fonts.load('700 56px Caveat')]);

  if (image instanceof HTMLImageElement) await image.decode();
  paintWinter(canvas, 1080, 1920, 1470);
  const ctx = canvas.getContext('2d');
  ctx.resetTransform();
  ctx.textAlign = 'center';
  ctx.font = '660 138px Fredoka';
  ctx.fillStyle = '#fffaf1';
  ctx.fillText(username ? 'Meu GitHub' : 'Seu GitHub', 540, 300);
  ctx.fillStyle = '#ffcf56';
  ctx.fillText('virou Natal!', 540, 436);
  if (username) {
    ctx.fillStyle = '#fff';
    ctx.font = '800 56px Nunito';
    ctx.fillText('@' + username, 540, 532, 940);
  }
  ctx.drawImage(image, 50, 555, 980, 980);
  ctx.fillStyle = '#102950';
  ctx.font = '800 48px Nunito';
  ctx.fillText(username ? profileFacts(repositories) : 'Monte a sua com o GitHub', 540, 1600, 940);
  ctx.font = '700 56px Caveat';
  ctx.fillText(phrase, 540, 1683, 970);
  ctx.font = '650 40px Fredoka';
  ctx.fillStyle = '#fffaf1';
  ctx.fillText('Repoel', 540, 144);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      if (blob) resolve(new File([blob], `repoel-${username || 'natal'}.png`, { type: blob.type }));
      else reject(new Error('PNG indisponível'));
    }),
  );
}

export function setupSharing(tree, getProfile) {
  const dialog = document.querySelector('dialog');
  const preview = dialog.querySelector('canvas');
  const download = dialog.querySelector('[data-download]');
  const message = dialog.querySelector('[data-share-message]');
  const send = dialog.querySelector('[data-send]');
  const copy = dialog.querySelector('[data-copy]');
  const status = dialog.querySelector('[role=status]');
  const field = dialog.querySelector('input');
  const change = dialog.querySelector('[data-phrase]');
  let file, url, text;
  let revision = 0;

  function open() {
    const { username, repositories } = getProfile();
    url = treeLink(location.href, username);
    text = username
      ? `O GitHub de @${username} virou Natal! Como ficou a sua árvore?`
      : 'Bora montar nossa árvore de Natal com o GitHub?';
    dialog.querySelector('h2').textContent = username ? 'Sua árvore nos Stories' : 'Convide a galera';
    message.textContent = username
      ? 'Mande o cartão no grupo ou salve a imagem para postar nos Stories.'
      : 'Mande o link e descubra como fica a árvore de cada amigo.';
    field.hidden = preview.hidden = download.hidden = true;
    send.hidden = !navigator.share;
    let phraseIndex = 0;
    const image = tree.snapshot();
    dialog.showModal();
    const refresh = () => prepare(image, username, repositories, phrases[phraseIndex]);
    change.onclick = () => {
      phraseIndex = (phraseIndex + 1) % phrases.length;
      refresh();
    };
    refresh();
  }

  async function prepare(image, username, repositories, phrase) {
    const request = ++revision;
    change.disabled = send.disabled = true;
    download.hidden = true;
    status.textContent = 'Preparando cartão…';
    if (download.href) URL.revokeObjectURL(download.href);
    file = null;
    try {
      const card = await createCard(preview, image, username, repositories, phrase);
      if (request !== revision) return;
      file = card;
      download.download = file.name;
      download.href = URL.createObjectURL(file);
      change.disabled = preview.hidden = download.hidden = false;
      status.textContent = '';
    } catch {
      status.textContent = 'A imagem não ficou pronta. Você pode compartilhar o link.';
    }
    if (request !== revision) return;
    const canSendImage = file && navigator.canShare?.({ files: [file] });
    send.textContent = canSendImage ? 'Enviar imagem' : 'Enviar link';
    send.disabled = false;
    send.onclick = async () => {
      try {
        await navigator.share(canSendImage ? { files: [file] } : { url, text });
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Use as opções abaixo para compartilhar.';
      }
    };
  }

  document.querySelectorAll('[data-share]').forEach((button) => button.addEventListener('click', open));
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copiado!';
    } catch {
      field.hidden = false;
      field.value = url;
      field.select();
      status.textContent = 'Copie o link selecionado.';
    }
  });
  dialog.querySelector('.dismiss').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    revision++;
    if (download.href) URL.revokeObjectURL(download.href);
    download.removeAttribute('href');
  });
}
