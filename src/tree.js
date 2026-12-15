import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildDiorama } from './diorama.js';
import { TIERS } from './score.js';

const ORANGE = 0xff4a1f;

function normalizeModel(source, targetSize) {
  const model = source.clone(true);
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.material = Array.isArray(child.material)
      ? child.material.map((material) => material.clone())
      : child.material.clone();
  });
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z) || 1;
  model.position.sub(center);

  const group = new THREE.Group();
  group.add(model);
  group.scale.setScalar(targetSize / maxDimension);
  return group;
}

function fallbackOrnament(tier) {
  const material = new THREE.MeshStandardMaterial({
    color: tier.id === 'snowflake' ? 0xf3f7ff : tier.id === 'present' ? ORANGE : 0xd9a441,
    metalness: tier.id === 'snowflake' ? 0.5 : 0.15,
    roughness: 0.5,
  });
  const geometry =
    tier.id === 'present'
      ? new THREE.BoxGeometry(0.32, 0.32, 0.32)
      : tier.id === 'candy'
        ? new THREE.TorusGeometry(0.18, 0.055, 8, 22, Math.PI * 1.4)
        : tier.id === 'snowflake'
          ? new THREE.OctahedronGeometry(0.22, 0)
          : new THREE.SphereGeometry(0.19, 14, 10);
  return new THREE.Group().add(new THREE.Mesh(geometry, material));
}

function assignRepository(object, repository) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.userData.repository = repository;
    }
  });
}

export async function createRepositoryTree({ container, pauseButton, tooltip, onSelect, onReady, onError }) {
  const fallback = container.querySelector('[data-scene-fallback]');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    fallback.hidden = false;
    pauseButton.hidden = true;
    container.querySelector('.tree-help').hidden = true;
    onError?.(error);
    return { setRepositories() {}, selectRepository() {}, snapshot: () => fallback };
  }

  renderer.domElement.className = 'tree-canvas';
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute(
    'aria-label',
    'Árvore de Natal 3D com enfeites, boneco de neve e presentes',
  );
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.55, 3.55, 6.52, -0.58, 0.1, 50);
  camera.position.set(0, 2.75, 20);
  camera.rotation.x = -0.137;
  const key = new THREE.DirectionalLight(0xfff3df, 2.18);
  key.position.set(-4, 7, 5);
  const rim = new THREE.DirectionalLight(0xadebff, 2.7);
  rim.position.set(3, 3, -4);
  scene.add(new THREE.HemisphereLight(0xf5fbff, 0xcbdeff, 1.59), key, rim);

  const { root, leaves, slots, decorate, snowmanGroup } = buildDiorama(scene);
  const ornamentsRoot = new THREE.Group();
  root.add(ornamentsRoot);
  const loader = new GLTFLoader();
  const tierModels = new Map();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches;
  let pointerStart = null;
  let visible = true;
  let frame = 0;
  let last = 0;
  let dirty = true;
  let selected = null;
  let hovered = null;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tooltipName = tooltip.querySelector('[data-tooltip-name]');
  const tooltipMeta = tooltip.querySelector('[data-tooltip-meta]');

  function setPaused(value) {
    paused = value;
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.setAttribute('aria-label', paused ? 'Retomar animação' : 'Pausar animação');
  }

  function render(time) {
    frame = 0;
    if (!visible) return;
    if (!paused && !pointerStart && !hovered) {
      root.rotation.y += Math.min(time - last, 50) * 0.000105;
      dirty = true;
    }
    last = time;
    if (dirty) {
      renderer.render(scene, camera);
      dirty = false;
    }
    frame = requestAnimationFrame(render);
  }

  function resize() {
    const side = renderer.domElement.clientWidth;
    if (!side) return;
    const size = Math.min(1500, Math.round(side * Math.min(devicePixelRatio, 2)));
    renderer.setSize(size, size, false);
    renderer.render(scene, camera);
  }

  function snapshot() {
    const size = renderer.domElement.width;
    renderer.setSize(1080, 1080, false);
    renderer.render(scene, camera);
    const photo = document.createElement('canvas');
    photo.width = photo.height = 1080;
    photo.getContext('2d').drawImage(renderer.domElement, 0, 0);
    renderer.setSize(size, size, false);
    renderer.render(scene, camera);
    return photo;
  }

  setPaused(paused);
  motion.addEventListener('change', () => setPaused(motion.matches));
  new ResizeObserver(resize).observe(renderer.domElement);
  resize();
  fallback.hidden = true;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !frame) frame = requestAnimationFrame(render);
  });
  observer.observe(container);
  pauseButton.addEventListener('click', () => setPaused(!paused));
  onReady?.();

  await Promise.all(
    TIERS.map(async (tier) => {
      try {
        const gltf = await loader.loadAsync(tier.model);
        tierModels.set(tier.id, gltf.scene);
      } catch {
        tierModels.set(tier.id, null);
      }
    }),
  );

  function setGlow(ornament, intensity) {
    ornament?.traverse((child) => {
      if (!child.isMesh) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => {
        if (!material.emissive) return;
        if (!material.userData.repoBaseEmissive) {
          material.userData.repoBaseEmissive = material.emissive.clone();
          material.userData.repoBaseEmissiveIntensity = material.emissiveIntensity;
        }
        if (intensity > 0) {
          material.emissive.set(ORANGE);
          material.emissiveIntensity = intensity;
        } else {
          material.emissive.copy(material.userData.repoBaseEmissive);
          material.emissiveIntensity = material.userData.repoBaseEmissiveIntensity;
        }
      });
    });
  }

  function updateOrnamentVisual(ornament) {
    if (!ornament) return;
    dirty = true;
    const multiplier = ornament === selected ? 1.34 : ornament === hovered ? 1.12 : 1;
    ornament.scale.copy(ornament.userData.baseScale).multiplyScalar(multiplier);
    setGlow(ornament, ornament === hovered ? 0.55 : ornament === selected ? 0.28 : 0);
  }

  function setRepositories(repositories) {
    ornamentsRoot.traverse((child) => {
      if (!child.isMesh) return;
      for (const material of [child.material].flat()) material.dispose();
      if (!tierModels.get(child.userData.repository.tier.id)) child.geometry.dispose();
    });
    ornamentsRoot.clear();
    selected = null;
    hovered = null;
    tooltip.hidden = true;
    const occupied = new Set();
    root.rotation.y = 0;
    repositories.forEach((repository, index) => {
      const slotIndex = (index * 37) % slots.length;
      const { angle, h, r } = slots[slotIndex];
      occupied.add(slotIndex);
      const source = tierModels.get(repository.tier.id);
      const ornament = source
        ? normalizeModel(source, repositories.length > 50 ? 0.325 : 0.42)
        : fallbackOrnament(repository.tier);
      ornament.position.set(Math.sin(angle) * r, h, Math.cos(angle) * r);
      ornament.rotation.y = angle;
      ornament.userData.repository = repository;
      ornament.userData.baseScale = ornament.scale.clone();
      assignRepository(ornament, repository);
      ornamentsRoot.add(ornament);
    });
    decorate(occupied);
    dirty = true;
  }

  function selectRepository(repository, faceCamera = true) {
    const previous = selected;
    selected = repository ? ornamentFor(repository) : null;
    if (selected && faceCamera) root.rotation.y = -selected.rotation.y;
    updateOrnamentVisual(previous);
    updateOrnamentVisual(selected);
    dirty = true;
  }

  function hitAt(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return ornamentsRoot.children.length
      ? raycaster.intersectObjects([ornamentsRoot, leaves, snowmanGroup], true)[0]
      : null;
  }

  function ornamentFor(repository) {
    return (
      ornamentsRoot.children.find((ornament) => ornament.userData.repository?.id === repository?.id) ?? null
    );
  }

  function setHovered(ornament) {
    if (hovered === ornament) return;
    const previous = hovered;
    hovered = ornament;
    updateOrnamentVisual(previous);
    updateOrnamentVisual(hovered);
  }

  function showTooltip(repository, event) {
    if (!tooltip || !tooltipName || !tooltipMeta) return;
    tooltipName.textContent = repository.name;
    tooltipMeta.textContent = `${repository.score} pontos · ${repository.tier.label}`;
    tooltip.hidden = false;
    const bounds = container.getBoundingClientRect();
    const x = event.clientX - bounds.left + 16;
    const y = event.clientY - bounds.top + 16;
    tooltip.style.left = `${Math.max(12, Math.min(x, bounds.width - tooltip.offsetWidth - 12))}px`;
    tooltip.style.top = `${Math.max(12, Math.min(y, bounds.height - tooltip.offsetHeight - 12))}px`;
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    pointerStart = { x: event.clientX, y: event.clientY, rotation: root.rotation.y };
    canvas.setPointerCapture(event.pointerId);
    setHovered(null);
    tooltip.hidden = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!event.isPrimary) return;
    if (pointerStart) {
      root.rotation.y = pointerStart.rotation + ((event.clientX - pointerStart.x) * 6) / canvas.clientWidth;
      dirty = true;
      return;
    }
    if (event.pointerType !== 'mouse') return;
    const repository = hitAt(event)?.object.userData.repository;
    setHovered(repository ? ornamentFor(repository) : null);
    canvas.style.cursor = repository ? 'pointer' : 'grab';
    if (repository) showTooltip(repository, event);
    else tooltip.hidden = true;
  });
  canvas.addEventListener('pointerleave', () => {
    setHovered(null);
    tooltip.hidden = true;
  });
  canvas.addEventListener('pointercancel', () => {
    pointerStart = null;
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!event.isPrimary || !pointerStart) return;
    if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 6) {
      const repository = hitAt(event)?.object.userData.repository;
      if (repository) {
        selectRepository(repository, false);
        onSelect(repository);
      }
    }
    pointerStart = null;
  });

  return { setRepositories, selectRepository, snapshot };
}
