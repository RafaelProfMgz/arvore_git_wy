import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TIERS } from './score.js';

const TREE_MODEL = '/assets/models/holiday/tree.glb';
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const ORANGE = 0xff4a1f;
const GREEN = 0x173f33;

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

function proceduralTree() {
  const group = new THREE.Group();
  const foliage = new THREE.MeshStandardMaterial({ color: GREEN, roughness: 0.86 });
  const trunk = new THREE.MeshStandardMaterial({ color: 0x6b4931, roughness: 0.9 });
  [
    { radius: 1.7, height: 2.2, y: 0.9 },
    { radius: 1.32, height: 2.0, y: 2.05 },
    { radius: 0.92, height: 1.7, y: 3.05 },
  ].forEach(({ radius, height, y }) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 18), foliage);
    cone.position.y = y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
  });
  const trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.9, 12), trunk);
  trunkMesh.position.y = -0.15;
  trunkMesh.castShadow = true;
  group.add(trunkMesh);
  return group;
}

function fallbackOrnament(tier) {
  const material = new THREE.MeshStandardMaterial({
    color: tier.id === 'snowflake' ? 0xf3f7ff : tier.id === 'present' ? ORANGE : 0xd9a441,
    metalness: tier.id === 'snowflake' ? 0.5 : 0.15,
    roughness: 0.5,
  });
  const geometry = tier.id === 'present'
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
      child.castShadow = true;
    }
  });
}

export async function createRepositoryTree({ container, pauseButton, tooltip, onSelect, onReady, onError }) {
  const fallback = container.querySelector('[data-scene-fallback]');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    fallback?.removeAttribute('hidden');
    onError?.(error);
    return { setRepositories() {}, selectRepository() {}, setPaused() {} };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(container.clientWidth, container.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'tree-canvas';
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Árvore de Natal 3D que representa os repositórios carregados');
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x121416, 0.042);

  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 60);
  camera.position.set(0, 2.45, 7.3);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 5.1;
  controls.maxDistance = 9.2;
  controls.minPolarAngle = Math.PI * 0.27;
  controls.maxPolarAngle = Math.PI * 0.63;
  controls.target.set(0, 2.1, 0);
  controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotateSpeed = 0.42;

  scene.add(new THREE.HemisphereLight(0xdce8ff, 0x14110d, 2.2));
  const key = new THREE.DirectionalLight(0xffe8cf, 3.2);
  key.position.set(4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const rim = new THREE.PointLight(ORANGE, 34, 9, 2);
  rim.position.set(-3.2, 2.4, 2.5);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.35, 64),
    new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.98, transparent: true, opacity: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.55;
  floor.receiveShadow = true;
  scene.add(floor);

  const treeRoot = new THREE.Group();
  treeRoot.rotation.y = -0.25;
  scene.add(treeRoot);

  const ornamentsRoot = new THREE.Group();
  treeRoot.add(ornamentsRoot);
  const idleLightsRoot = new THREE.Group();
  treeRoot.add(idleLightsRoot);

  const loader = new GLTFLoader();
  const tierModels = new Map();

  try {
    const treeGltf = await loader.loadAsync(TREE_MODEL);
    const tree = normalizeModel(treeGltf.scene, 5.25);
    tree.position.y = 2.04;
    tree.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    treeRoot.add(tree);
  } catch {
    treeRoot.add(proceduralTree());
  }

  await Promise.all(TIERS.map(async (tier) => {
    try {
      const gltf = await loader.loadAsync(tier.model);
      tierModels.set(tier.id, gltf.scene);
    } catch {
      tierModels.set(tier.id, null);
    }
  }));

  const idleGeometry = new THREE.SphereGeometry(0.075, 10, 8);
  const idleMaterials = [
    new THREE.MeshStandardMaterial({ color: ORANGE, emissive: 0x441006, emissiveIntensity: 0.6 }),
    new THREE.MeshStandardMaterial({ color: 0xe3bd65, metalness: 0.65, roughness: 0.28 }),
  ];
  for (let index = 0; index < 26; index += 1) {
    const t = (index + 1) / 27;
    const radius = 1.58 * (1 - t) + 0.15;
    const angle = index * GOLDEN_ANGLE;
    const light = new THREE.Mesh(idleGeometry, idleMaterials[index % idleMaterials.length]);
    light.position.set(Math.cos(angle) * radius, 0.1 + t * 4.35, Math.sin(angle) * radius);
    idleLightsRoot.add(light);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tooltipName = tooltip?.querySelector('[data-tooltip-name]');
  const tooltipMeta = tooltip?.querySelector('[data-tooltip-meta]');
  let selected = null;
  let hovered = null;
  let repositories = [];
  let paused = !controls.autoRotate;
  let visible = true;
  let frame = 0;
  let pointerStart = null;

  function setPaused(nextPaused) {
    paused = nextPaused;
    controls.autoRotate = !paused && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (pauseButton) {
      pauseButton.setAttribute('aria-pressed', String(paused));
      pauseButton.setAttribute('aria-label', paused ? 'Retomar rotação da árvore' : 'Pausar rotação da árvore');
      pauseButton.innerHTML = paused
        ? '<span aria-hidden="true">▶</span><span>Girar</span>'
        : '<span aria-hidden="true">Ⅱ</span><span>Pausar</span>';
    }
  }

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
    const multiplier = ornament === selected ? 1.34 : ornament === hovered ? 1.12 : 1;
    ornament.scale.copy(ornament.userData.baseScale).multiplyScalar(multiplier);
    setGlow(ornament, ornament === hovered ? 0.55 : ornament === selected ? 0.28 : 0);
  }

  function clearOrnaments() {
    ornamentsRoot.clear();
    selected = null;
    hovered = null;
    if (tooltip) tooltip.hidden = true;
  }

  function setRepositories(nextRepositories) {
    repositories = nextRepositories;
    clearOrnaments();
    idleLightsRoot.visible = repositories.length === 0;

    repositories.forEach((repository, index) => {
      const t = repositories.length === 1 ? 0.5 : 0.08 + (index / Math.max(1, repositories.length - 1)) * 0.86;
      const radius = 1.53 * (1 - t) + 0.18;
      const angle = index * GOLDEN_ANGLE + (repository.score / 100) * 0.4;
      const source = tierModels.get(repository.tier.id);
      const ornament = source ? normalizeModel(source, 0.38) : fallbackOrnament(repository.tier);
      ornament.position.set(Math.cos(angle) * radius, -0.02 + t * 4.32, Math.sin(angle) * radius);
      ornament.rotation.y = -angle + Math.PI / 2;
      ornament.userData.repository = repository;
      ornament.userData.baseScale = ornament.scale.clone();
      assignRepository(ornament, repository);
      ornamentsRoot.add(ornament);
    });
  }

  function selectRepository(repository) {
    const previous = selected;
    selected = ornamentsRoot.children.find((ornament) => ornament.userData.repository?.id === repository?.id) ?? null;
    updateOrnamentVisual(previous);
    updateOrnamentVisual(selected);
    if (selected) {
      const worldPosition = selected.getWorldPosition(new THREE.Vector3());
      controls.target.lerp(new THREE.Vector3(0, Math.max(1.5, worldPosition.y), 0), 0.32);
    }
  }

  function hitAt(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(ornamentsRoot.children, true).find((item) => item.object.userData.repository) ?? null;
  }

  function ornamentFor(repository) {
    return ornamentsRoot.children.find((ornament) => ornament.userData.repository?.id === repository?.id) ?? null;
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

  function pick(event) {
    const hit = hitAt(event);
    if (hit) {
      selectRepository(hit.object.userData.repository);
      onSelect?.(hit.object.userData.repository);
    }
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  renderer.domElement.addEventListener('pointermove', (event) => {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    const hit = hitAt(event);
    const repository = hit?.object.userData.repository;
    const ornament = repository ? ornamentFor(repository) : null;
    setHovered(ornament);
    renderer.domElement.style.cursor = ornament ? 'pointer' : 'grab';
    if (repository) showTooltip(repository, event);
    else if (tooltip) tooltip.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => {
    setHovered(null);
    if (tooltip) tooltip.hidden = true;
    renderer.domElement.style.cursor = 'grab';
  });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!pointerStart) return;
    if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 6) pick(event);
    pointerStart = null;
  });
  pauseButton?.addEventListener('click', () => setPaused(!paused));

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !frame) frame = requestAnimationFrame(render);
  }, { rootMargin: '120px' });
  observer.observe(container);

  function render() {
    frame = 0;
    if (!visible) return;
    controls.update();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  }

  setPaused(paused);
  frame = requestAnimationFrame(render);
  fallback?.setAttribute('hidden', '');
  onReady?.();

  return { setRepositories, selectRepository, setPaused };
}
