import { floorOfRoom, type Floor, type House, type Side } from '../../lib/estate/houses';
import type { EstateView, EstateViewer } from './viewer';

type ModelState = 'idle' | 'loading' | 'ready' | 'failed';

export interface Selection {
  house?: House;
  view: Side | Floor;
  roomId?: string;
}

interface StageOptions {
  initial: Selection;
  unitNotes?: Record<string, string>;
  onHouse: (house: House) => void;
  onChange?: (selection: Selection) => void;
}

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software|basic render/i;

const isFloor = (view: Side | Floor): view is Floor => view === 'ground' || view === 'upper';

/** Connects the 3D model with the floor plans, room lists and view buttons inside `root`. */
export function initEstateStage(root: HTMLElement, signal: AbortSignal, options: StageOptions) {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const findAll = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  const canvasHost = find('[data-estate-canvas]');
  let selection = options.initial;
  let floorPlan = floorOf(selection);
  let modelState: ModelState = 'idle';
  let hasLookedAround = false;
  let viewer: EstateViewer | undefined;

  const viewSwitch = find('[data-estate-toolbar] [data-view-switch]');
  const roomBar = root.querySelector<HTMLElement>('[data-room-bar]');
  const visibleRooms = () => findAll('[data-room]').filter((element) => !element.closest('[hidden]'));

  const render = () => {
    const { view, roomId } = selection;
    floorPlan = floorOf(selection) ?? floorPlan;
    options.onChange?.(selection);

    for (const element of findAll('[data-floor-panel]')) element.hidden = element.dataset.floorPanel !== floorPlan;
    for (const element of findAll('[data-view]')) {
      const isShown = element.dataset.view === view || element.dataset.view === floorPlan;
      element.setAttribute('aria-pressed', String(isShown));
    }
    viewSwitch.querySelector('[data-view-from-above]')?.setAttribute('aria-pressed', String(isFloor(view)));
    for (const element of findAll('[data-room]')) {
      element.setAttribute('aria-pressed', String(element.dataset.room === roomId));
    }

    viewSwitch.hidden = Boolean(roomId);
    if (roomBar) roomBar.hidden = !roomId;
    if (roomId) {
      const room = visibleRooms().find(({ dataset }) => dataset.room === roomId);
      find('[data-room-title]').textContent = room?.dataset.roomName ?? '';
    }

    root.dataset.state = modelState;
    root.dataset.view = roomId ? 'room' : view;
    const notice = roomId && modelState === 'ready' && !hasLookedAround ? 'room' : modelState;
    for (const element of findAll('[data-notice-for]')) element.hidden = element.dataset.noticeFor !== notice;
  };

  const select = (change: Partial<Selection>) => {
    selection = { ...selection, ...change };
    render();
    viewer?.show(estateView(selection));
  };
  const enterRoom = (roomId: string) => select({ view: floorOfRoom(roomId), roomId });
  const stepRoom = (step: number) => {
    const ids = visibleRooms().map(({ dataset }) => dataset.room!);
    const current = ids.indexOf(selection.roomId!);
    enterRoom(ids[(current + step + ids.length) % ids.length]);
  };

  const startModel = async () => {
    if (modelState !== 'idle') return;
    modelState = 'loading';
    render();
    try {
      const { EstateViewer } = await import('./viewer');
      if (signal.aborted) return;
      const loadingViewer = new EstateViewer(canvasHost, options.unitNotes ?? {}, {
        onHouse: options.onHouse,
        onRoom: enterRoom,
      });
      signal.addEventListener('abort', () => loadingViewer.dispose());
      await loadingViewer.ready;
      if (signal.aborted) return;
      viewer = loadingViewer;
      viewer.show(estateView(selection));
      modelState = 'ready';
    } catch (error) {
      console.error('The estate model could not be shown', error);
      modelState = 'failed';
    }
    render();
  };

  root.addEventListener('click', ({ target }) => {
    const control = target instanceof Element && target.closest<HTMLElement | SVGElement>('button, [data-room]');
    if (!control) return;
    const { view, room, stepRoom: step, zoom } = control.dataset;
    if (view) select({ view: view as Selection['view'], roomId: undefined });
    else if (room) enterRoom(room);
    else if (step) stepRoom(Number(step));
    else if (zoom) viewer?.zoom(Number(zoom));
    else if ('viewFromAbove' in control.dataset) select({ view: floorPlan, roomId: undefined });
    else if ('startModel' in control.dataset) startModel();
  });
  root.addEventListener('keydown', (event) => {
    const isActivation = event.key === 'Enter' || event.key === ' ';
    if (!isActivation || !(event.target instanceof SVGElement)) return;
    event.preventDefault();
    enterRoom(event.target.dataset.room!);
  });
  canvasHost.addEventListener('pointerdown', () => {
    if (!selection.roomId || hasLookedAround) return;
    hasLookedAround = true;
    render();
  });

  render();
  if (canAffordModel()) whenNearby(root, signal, () => whenIdle(startModel));
  return { select };
}

function floorOf({ view }: Selection): Floor | undefined {
  return isFloor(view) ? view : undefined;
}

function estateView({ house, view, roomId }: Selection): EstateView {
  if (isFloor(view) && house) {
    return roomId ? { type: 'room', house, roomId } : { type: 'floor', house, floor: view };
  }
  const side: Side = view === 'garden' ? 'garden' : 'street';
  return house ? { type: 'house', house, side } : { type: 'estate', side };
}

/** Without a graphics card the model freezes the page while it draws, so visitors start it themselves. */
function canAffordModel() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return !connection?.saveData && hasGraphicsCard();
}

function hasGraphicsCard() {
  const context = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!context) return false;

  const info = context.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(context.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER));
  context.getExtension('WEBGL_lose_context')?.loseContext();
  return !SOFTWARE_RENDERER.test(renderer);
}

function whenNearby(element: HTMLElement, signal: AbortSignal, task: () => void) {
  const observer = new IntersectionObserver(
    ([{ isIntersecting }]) => {
      if (!isIntersecting) return;
      observer.disconnect();
      task();
    },
    { rootMargin: '100% 0px' },
  );
  observer.observe(element);
  signal.addEventListener('abort', () => observer.disconnect());
}

function whenIdle(task: () => void) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(task, { timeout: 2000 });
  else setTimeout(task, 200);
}
