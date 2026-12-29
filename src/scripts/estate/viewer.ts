import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { roomsOf } from '../../lib/estate/floor-plan';
import { HOUSES, type Floor, type House, type HouseKind, type Side } from '../../lib/estate/houses';
import { fixedMaterials, surfaces, type Surface, type SurfaceOption } from '../../lib/estate/materials';
import { modelUrls, textureUrl } from './assets';

export type EstateView =
  | { type: 'estate'; side: Side }
  | { type: 'house'; house: House; side: Side }
  | { type: 'floor'; house: House; floor: Floor }
  | { type: 'room'; house: House; roomId: string };

interface ViewerCallbacks {
  onHouse: (house: House) => void;
  onRoom: (roomId: string) => void;
}

type Point = [x: number, y: number, z: number];
type Shot = [position: Point, target: Point];

const PARTS = ['Parter', 'Pietro', 'Dach', 'Wyposazenie_parter', 'Wyposazenie_pietro'];
const PARTS_IN_CUTAWAY: Record<Floor, string[]> = {
  ground: ['Parter', 'Wyposazenie_parter'],
  upper: ['Parter', 'Pietro', 'Wyposazenie_pietro'],
};
const TEMPLATE_NODES: Record<HouseKind, string> = { corner: 'Dom_1', middle: 'Dom_2' };
const FLOOR_HEIGHT: Record<Floor, number> = { ground: 0, upper: 3 };

/** Shots are framed for the corner house; the middle one is narrower on the party-wall side. */
const MIDDLE_HOUSE_SHIFT = 0.24;
const ROOM_SHOTS: Record<string, Shot> = {
  '0.1': [[2.75, 1.6, 8.7], [0.8, 1, 9.4]],
  '0.2': [[3.6, 1.6, 7], [1, 1.1, 8]],
  '0.3': [[2.25, 1.65, 7.05], [1.5, 0.9, 5.2]],
  '0.4': [[1.5, 1.55, 3.9], [5.2, 1.1, 1.6]],
  '0.5': [[4.3, 1.9, 10.35], [5.75, 0.8, 7.2]],
  '1.1': [[3.3, 4.65, 7], [2.5, 4.1, 3.6]],
  '1.2': [[4.05, 4.6, 5.2], [7, 3.9, 5]],
  '1.3': [[0.75, 4.6, 0.8], [3.2, 3.8, 2.4]],
  '1.4': [[4.05, 4.6, 3.1], [6.8, 3.9, 1.3]],
  '1.5': [[4.95, 4.6, 6.4], [6, 3.7, 10]],
  '1.6': [[2.5, 4.6, 7.6], [2.9, 3.9, 10.9]],
};
/** The kitchen is on the opposite side in middle houses. */
const MIDDLE_LIVING_ROOM_SHOT: Shot = [[6.2, 1.55, 3.9], [2.4, 1.1, 1.5]];

const SKY = { zenith: '#7fa9d6', middle: '#b9cfe2', haze: '#e3e9ec' };
const CUTAWAY_BACKGROUND = '#dedbd5';
const FLIGHT_MS = 900;
const CLICK_TOLERANCE_PX = 6;
const ROOM_FIELD_OF_VIEW = { portrait: 80, landscape: 68 };

/** NVIDIA's OpenGL driver drops some meshes from the first frame after a view change; the next ones are complete. */
const SETTLING_FRAMES = 4;

/** Unlike TextureLoader, decodes images outside the main thread. */
const textureImages = new THREE.ImageBitmapLoader().setOptions({
  premultiplyAlpha: 'none',
  colorSpaceConversion: 'none',
});

const letPageRespond = () => new Promise<void>((resolve) => setTimeout(resolve));

const vector = ([x, y, z]: Point) => new THREE.Vector3(x, y, z);

interface Flight {
  startedAt: number;
  position: { from: THREE.Vector3; to: THREE.Vector3 };
  target: { from: THREE.Vector3; to: THREE.Vector3 };
  fieldOfView: { from: number; to: number };
}

export class EstateViewer {
  readonly ready: Promise<void>;
  readonly #host: HTMLElement;
  readonly #labels: HTMLElement;
  readonly #callbacks: ViewerCallbacks;
  readonly #unitNotes: Record<string, string>;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene = new THREE.Scene();
  readonly #camera = new THREE.PerspectiveCamera(40, 1, 0.05, 300);
  readonly #controls: OrbitControls;
  readonly #sky = skyTexture();
  readonly #cutawayBackground = new THREE.Color(CUTAWAY_BACKGROUND);
  readonly #materials = new Map<string, THREE.MeshStandardMaterial>();
  readonly #textures = new Map<string, Promise<THREE.Texture>>();
  readonly #houses = new Map<string, THREE.Object3D>();
  readonly #outdoors = new THREE.Group();
  readonly #reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  readonly #listeners = new AbortController();
  readonly #resizeObserver: ResizeObserver;
  #tags: { element: HTMLElement; point: THREE.Vector3 }[] = [];
  #view: EstateView = { type: 'estate', side: 'street' };
  #flight?: Flight;
  #hasFramedCamera = false;
  #framesToDraw = 0;

  constructor(host: HTMLElement, unitNotes: Record<string, string>, callbacks: ViewerCallbacks) {
    this.#host = host;
    this.#unitNotes = unitNotes;
    this.#callbacks = callbacks;
    this.#renderer = createRenderer();
    this.#labels = document.createElement('div');
    this.#labels.className = 'estate-labels';
    host.append(this.#renderer.domElement, this.#labels);

    this.#controls = this.#createControls();
    this.#addLighting();
    this.#listenForHousePicks();
    this.#resizeObserver = new ResizeObserver(() => this.#resize());
    this.#resizeObserver.observe(host);
    this.#resize();
    this.ready = this.#load();
  }

  show(view: EstateView) {
    this.#view = view;
    const cutaway = view.type === 'floor';

    for (const [unitNumber, house] of this.#houses) {
      house.visible = !cutaway || unitNumber === view.house.unitNumber;
      for (const part of house.children) {
        part.visible = !cutaway || PARTS_IN_CUTAWAY[view.floor].includes(part.name);
      }
    }
    this.#outdoors.visible = !cutaway;
    this.#scene.background = cutaway ? this.#cutawayBackground : this.#sky;
    this.#renderer.toneMappingExposure = view.type === 'room' ? 1.15 : 0.8;
    this.#renderer.shadowMap.needsUpdate = true;
    this.#showLabels();
    this.#frameCamera();
    this.#requestDraw();
  }

  zoom(factor: number) {
    if (this.#view.type === 'room') return;
    const { target, minDistance, maxDistance } = this.#controls;
    const offset = this.#camera.position.clone().sub(target);
    offset.setLength(THREE.MathUtils.clamp(offset.length() * factor, minDistance, maxDistance));
    this.#moveCamera(target.clone().add(offset), target.clone(), this.#camera.fov);
  }

  async setSurface({ materials, modelTileSizeM = 1 }: Pick<Surface, 'materials' | 'modelTileSizeM'>, option: SurfaceOption) {
    const map = option.texture
      ? await this.#texture(option.texture, modelTileSizeM / (option.tileSizeM ?? modelTileSizeM))
      : null;

    for (const name of materials) {
      const material = this.#materials.get(name);
      if (!material) throw new Error(`Material "${name}" is missing from the estate model`);
      if (option.color) material.color.set(option.color);
      material.map = map;
      if (option.roughness !== undefined) material.roughness = option.roughness;
      if (option.metalness !== undefined) material.metalness = option.metalness;
      material.needsUpdate = true;
    }
    if (materials.includes('Pokrycie_dachu')) this.#matchRoofTrim(option);
    this.#requestDraw();
  }

  dispose() {
    this.#listeners.abort();
    this.#resizeObserver.disconnect();
    this.#renderer.setAnimationLoop(null);
    this.#controls.dispose();
    this.#scene.traverse((node) => {
      if (node instanceof THREE.Mesh) node.geometry.dispose();
    });
    this.#renderer.domElement.remove();
    this.#labels.remove();
    this.ready.catch(() => {}).then(() => this.#releaseRenderer());
  }

  /** compileAsync() keeps polling its materials and throws if the renderer is disposed meanwhile. */
  #releaseRenderer() {
    this.#renderer.dispose();
    this.#renderer.forceContextLoss();
  }

  #createControls() {
    const canvas = this.#renderer.domElement;
    canvas.addEventListener(
      'wheel',
      (event) => {
        const isPinch = event.ctrlKey;
        if (!isPinch) event.stopImmediatePropagation();
      },
      { capture: true, signal: this.#listeners.signal },
    );
    const controls = new OrbitControls(this.#camera, canvas);
    canvas.style.touchAction = 'pan-y';
    controls.enableDamping = true;
    controls.addEventListener('change', () => this.#requestDraw());
    controls.addEventListener('start', () => {
      this.#flight = undefined;
    });
    return controls;
  }

  #addLighting() {
    const environment = new THREE.PMREMGenerator(this.#renderer);
    this.#scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    this.#scene.environmentIntensity = 0.75;
    environment.dispose();

    const sun = new THREE.DirectionalLight('#fff8ee', 3);
    sun.position.set(2, 26, 34);
    sun.target.position.set(21, 0, 6);
    sun.castShadow = true;
    const shadowSize = window.matchMedia('(pointer: coarse)').matches ? 2048 : 4096;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -34, near: -30, far: 110 });
    this.#scene.add(sun, sun.target);
  }

  async #load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [estate, surroundings] = await Promise.all([
      loader.loadAsync(modelUrls.estate),
      loader.loadAsync(modelUrls.surroundings),
    ]);

    forEachMesh(estate.scene, ({ material }) => this.#materials.set(material.name, material));
    await letPageRespond();
    const corner = mergeHouse(estate.scene.getObjectByName(TEMPLATE_NODES.corner)!);
    await letPageRespond();
    const middle = mergeHouse(estate.scene.getObjectByName(TEMPLATE_NODES.middle)!);
    await letPageRespond();
    const templates = { corner, middle };
    for (const house of HOUSES) {
      const model = templates[house.kind].clone();
      model.position.set(house.x, house.level, 0);
      model.scale.x = house.mirrored ? -1 : 1;
      this.#houses.set(house.unitNumber, model);
    }

    const terrain = estate.scene.children.filter(({ name }) => name.startsWith('Teren_'));
    terrain.forEach((surface) => forEachMesh(surface, (mesh) => (mesh.receiveShadow = true)));
    prepareSurroundings(surroundings.scene);
    this.#outdoors.add(...terrain, surroundings.scene);
    this.#scene.add(...this.#houses.values(), this.#outdoors);
    this.#scene.updateMatrixWorld(true);

    await Promise.all([
      ...Object.entries(fixedMaterials).map(([name, option]) => this.setSurface({ materials: [name] }, option)),
      ...Object.values(surfaces).map((surface) => this.setSurface(surface, surface.options[surface.selected])),
    ]);
    await this.#prepareFirstFrame();
    if (this.#listeners.signal.aborted) return;
    this.show(this.#view);
    this.#renderer.setAnimationLoop((time) => this.#animate(time));
  }

  /** Uploading and compiling everything in one frame would freeze scrolling on phones. */
  async #prepareFirstFrame() {
    const { signal } = this.#listeners;
    for (const texture of texturesIn(this.#scene)) {
      if (signal.aborted) return;
      this.#renderer.initTexture(texture);
      await letPageRespond();
    }
    if (!signal.aborted) await this.#renderer.compileAsync(this.#scene, this.#camera);
  }

  #matchRoofTrim({ seams = false }: SurfaceOption) {
    const { color } = this.#materials.get('Pokrycie_dachu')!;
    const ribs = this.#materials.get('Rabki_dachu')!;
    ribs.visible = seams;
    ribs.color.copy(color);
    this.#materials.get('Kalenica')!.color.copy(color);
  }

  #texture(name: string, repeat: number) {
    const key = `${name}@${repeat}`;
    const cached = this.#textures.get(key);
    if (cached) return cached;

    const loading = textureImages.loadAsync(textureUrl(name)).then((image) => {
      const texture = new THREE.Texture(image);
      texture.needsUpdate = true;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeat, repeat);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.flipY = false;
      texture.anisotropy = 8;
      return texture;
    });
    this.#textures.set(key, loading);
    return loading;
  }

  #frameCamera() {
    const isRoom = this.#view.type === 'room';
    this.#controls.enableZoom = this.#controls.enablePan = !isRoom;
    this.#controls.rotateSpeed = isRoom ? -0.35 : 0.8;
    this.#controls.minDistance = isRoom ? 0.1 : 6;
    this.#controls.maxDistance = isRoom ? 1 : 85;
    this.#controls.maxPolarAngle = Math.PI * (isRoom ? 0.85 : 0.49);

    switch (this.#view.type) {
      case 'estate':
        return this.#frameEstate(this.#view.side);
      case 'house':
        return this.#frameHouse(this.#view.house, this.#view.side);
      case 'floor':
        return this.#frameFloor(this.#view.house, this.#view.floor);
      case 'room':
        return this.#enterRoom(this.#view.house, this.#view.roomId);
    }
  }

  #frameEstate(side: Side) {
    const towardsViewer = side === 'street' ? 1 : -1;
    const target = new THREE.Vector3(20, 1, 6);
    const offset = new THREE.Vector3(-0.42, 0.42, towardsViewer).setLength(69 / Math.min(this.#camera.aspect, 1.9));
    this.#moveCamera(offset.add(target), target, 40);
  }

  #frameHouse(house: House, side: Side) {
    const target = this.#pointInHouse(house, [3.65, 4, 5.5]);
    const towardsViewer = side === 'street' ? 1 : -1;
    const distance = this.#camera.aspect < 1 ? 34 : 30;
    const offset = new THREE.Vector3(-0.45, 0.42, towardsViewer).setLength(distance);
    this.#moveCamera(offset.add(target), target, 40);
  }

  #frameFloor(house: House, floor: Floor) {
    const fieldOfView = 34;
    const target = this.#pointInHouse(house, [3.65, FLOOR_HEIGHT[floor] + 0.5, 6.2]);
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(fieldOfView / 2));
    const distance = Math.max(7 / halfHeight, 4.9 / (halfHeight * this.#camera.aspect)) + 2;
    const offset = new THREE.Vector3(0, 1, 0.42).setLength(distance);
    this.#moveCamera(offset.add(target), target, fieldOfView);
  }

  #enterRoom(house: House, roomId: string) {
    const isMiddle = house.kind === 'middle';
    const hasOwnShot = isMiddle && roomId === '0.4';
    const shift = isMiddle && !hasOwnShot ? MIDDLE_HOUSE_SHIFT : 0;
    const shot = hasOwnShot ? MIDDLE_LIVING_ROOM_SHOT : ROOM_SHOTS[roomId];
    const [position, target] = shot.map(([x, y, z]) => this.#pointInHouse(house, [x - shift, y, z]));
    const justAhead = target.sub(position).setLength(0.4).add(position);
    const { portrait, landscape } = ROOM_FIELD_OF_VIEW;
    this.#placeCamera(position, justAhead, this.#camera.aspect < 1 ? portrait : landscape);
  }

  #pointInHouse(house: House, point: Point) {
    return this.#houses.get(house.unitNumber)!.localToWorld(vector(point));
  }

  #placeCamera(position: THREE.Vector3, target: THREE.Vector3, fieldOfView: number) {
    this.#flight = undefined;
    this.#hasFramedCamera = true;
    this.#camera.fov = fieldOfView;
    this.#camera.position.copy(position);
    this.#camera.updateProjectionMatrix();
    this.#controls.target.copy(target);
    this.#controls.update();
    this.#requestDraw();
  }

  #moveCamera(position: THREE.Vector3, target: THREE.Vector3, fieldOfView: number) {
    const isLeavingRoom = this.#camera.fov >= ROOM_FIELD_OF_VIEW.landscape;
    if (this.#reducedMotion.matches || !this.#hasFramedCamera || isLeavingRoom) {
      return this.#placeCamera(position, target, fieldOfView);
    }
    this.#flight = {
      startedAt: performance.now(),
      position: { from: this.#camera.position.clone(), to: position },
      target: { from: this.#controls.target.clone(), to: target },
      fieldOfView: { from: this.#camera.fov, to: fieldOfView },
    };
  }

  #advanceFlight(time: number) {
    if (!this.#flight) return;
    const { startedAt, position, target, fieldOfView } = this.#flight;
    const progress = THREE.MathUtils.clamp((time - startedAt) / FLIGHT_MS, 0, 1);
    const eased = 1 - (1 - progress) ** 3;
    this.#camera.position.lerpVectors(position.from, position.to, eased);
    this.#controls.target.lerpVectors(target.from, target.to, eased);
    this.#camera.fov = THREE.MathUtils.lerp(fieldOfView.from, fieldOfView.to, eased);
    this.#camera.updateProjectionMatrix();
    if (progress === 1) this.#flight = undefined;
    this.#requestDraw();
  }

  #showLabels() {
    this.#tags = [];
    this.#labels.replaceChildren();
    if (this.#view.type === 'room') return;
    if (this.#view.type === 'floor') return this.#showRoomLabels(this.#view.house, this.#view.floor);

    const selected = this.#view.type === 'house' ? this.#view.house : undefined;
    for (const house of HOUSES) {
      const note = this.#unitNotes[house.unitNumber];
      const pin = this.#addTag('estate-pin', this.#pointInHouse(house, [3.65, 9.6, 5.3]), () =>
        this.#callbacks.onHouse(house),
      );
      pin.append(house.unitNumber, ...(note ? [textElement('small', note)] : []));
      pin.setAttribute('aria-label', ['Dom', house.unitNumber, note].filter(Boolean).join(' '));
      pin.setAttribute('aria-pressed', String(house === selected));
    }
  }

  #showRoomLabels(house: House, floor: Floor) {
    for (const { id, name, labelX, labelY } of roomsOf(house, floor)) {
      const point: Point = [labelX / 100, FLOOR_HEIGHT[floor] + 0.9, labelY / 100];
      const label = this.#addTag('estate-room-label', this.#pointInHouse(house, point), () =>
        this.#callbacks.onRoom(id),
      );
      label.append(name);
    }
  }

  #addTag(className: string, point: THREE.Vector3, onClick: () => void) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = className;
    element.addEventListener('click', onClick);
    this.#labels.append(element);
    this.#tags.push({ element, point });
    return element;
  }

  #listenForHousePicks() {
    const canvas = this.#renderer.domElement;
    const { signal } = this.#listeners;
    let pressed: PointerEvent | undefined;
    canvas.addEventListener('pointerdown', (event) => (pressed = event), { signal });
    canvas.addEventListener(
      'pointerup',
      (event) => {
        const showsHouses = this.#view.type === 'estate' || this.#view.type === 'house';
        if (!pressed || !showsHouses) return;
        const travelled = Math.hypot(event.clientX - pressed.clientX, event.clientY - pressed.clientY);
        if (travelled > CLICK_TOLERANCE_PX) return;
        const house = this.#houseAt(event);
        if (house) this.#callbacks.onHouse(house);
      },
      { signal },
    );
  }

  #houseAt({ clientX, clientY }: PointerEvent) {
    const box = this.#renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      1 - ((clientY - box.top) / box.height) * 2,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, this.#camera);
    const [hit] = ray.intersectObjects([...this.#houses.values()], true);
    const model = hit?.object.parent?.parent;
    return HOUSES.find(({ unitNumber }) => this.#houses.get(unitNumber) === model);
  }

  #resize() {
    const { clientWidth: width, clientHeight: height } = this.#host;
    if (!width || !height) return;
    const wasPortrait = this.#camera.aspect < 1;
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    this.#camera.updateProjectionMatrix();
    const isPortrait = this.#camera.aspect < 1;
    if (this.#hasFramedCamera && wasPortrait !== isPortrait) this.#frameCamera();
    this.#requestDraw();
  }

  #requestDraw() {
    this.#framesToDraw = SETTLING_FRAMES;
  }

  #animate(time: number) {
    this.#advanceFlight(time);
    this.#controls.update();
    if (this.#framesToDraw === 0) return;
    this.#framesToDraw--;
    this.#renderer.render(this.#scene, this.#camera);

    const { clientWidth, clientHeight } = this.#host;
    for (const { element, point } of this.#tags) {
      const { x, y, z } = point.clone().project(this.#camera);
      element.hidden = z > 1;
      element.style.transform = `translate(${((x + 1) / 2) * clientWidth}px, ${((1 - y) / 2) * clientHeight}px) translate(-50%, -100%)`;
    }
  }
}

function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  return renderer;
}

/** Below the horizon the sky keeps the haze color, which the edge of the terrain fades into. */
function skyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const context = canvas.getContext('2d')!;
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height / 2);
  gradient.addColorStop(0, SKY.zenith);
  gradient.addColorStop(0.7, SKY.middle);
  gradient.addColorStop(1, SKY.haze);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

type StandardMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

function forEachMesh(root: THREE.Object3D, visit: (mesh: StandardMesh) => void) {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) visit(node as StandardMesh);
  });
}

function texturesIn(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  forEachMesh(root, ({ material }) => {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
  });
  return textures;
}

/** The faded terrain edge is drawn before the window panes, and leaf edges are smoothed by MSAA. */
function prepareSurroundings(root: THREE.Object3D) {
  forEachMesh(root, (mesh) => {
    mesh.castShadow = !mesh.material.transparent;
    mesh.receiveShadow = true;
    if (mesh.material.transparent) mesh.renderOrder = -1;
    if (mesh.material.alphaTest) mesh.material.alphaToCoverage = true;
  });
}

/** Turns about 250 meshes into one per part and material, so six houses stay cheap to draw. */
function mergeHouse(template: THREE.Object3D) {
  template.position.set(0, 0, 0);
  template.rotation.set(0, 0, 0);
  template.scale.set(1, 1, 1);
  template.updateMatrixWorld(true);

  const house = new THREE.Group();
  for (const partName of PARTS) {
    const source = template.children.find(({ name }) => new RegExp(`^[NS]_${partName}[_.\\d]*$`).test(name));
    if (!source) throw new Error(`Part "${partName}" is missing from the estate model`);

    const piecesByMaterial = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>();
    forEachMesh(source, ({ geometry, material, matrixWorld }) => {
      const pieces = piecesByMaterial.get(material) ?? [];
      pieces.push(unpackGeometry(geometry).applyMatrix4(matrixWorld));
      piecesByMaterial.set(material, pieces);
    });

    const part = new THREE.Group();
    part.name = partName;
    for (const [material, pieces] of piecesByMaterial) {
      const mesh = new THREE.Mesh(mergeGeometries(pieces), material);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      part.add(mesh);
    }
    house.add(part);
  }
  return house;
}

/** Quantized attributes can't hold transformed coordinates, so they become plain floats. */
function unpackGeometry(source: THREE.BufferGeometry) {
  const result = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const attribute = source.getAttribute(name);
    const { count, itemSize } = attribute;
    const values = new Float32Array(count * itemSize);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < itemSize; k++) values[i * itemSize + k] = attribute.getComponent(i, k);
    }
    result.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
  }
  result.setIndex(new THREE.BufferAttribute(Uint32Array.from(source.index!.array), 1));
  return result;
}

function textElement(tag: 'small', text: string) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
