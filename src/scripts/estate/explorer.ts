import { findHouse, floorOfRoom, type Floor, type House, type Side } from '../../lib/estate/houses';
import type { EstateView, EstateViewer } from './viewer';

type StageView = Side | Floor;
type ModelState = 'idle' | 'loading' | 'ready' | 'failed';

interface Selection {
  house?: House;
  view: StageView;
  roomId?: string;
}

const STATUS_NOTES: Record<string, string> = { reserved: 'rezerwacja', sold: 'sprzedany' };

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software|basic render/i;

const isFloor = (view: StageView): view is Floor => view === 'ground' || view === 'upper';

export function initEstateExplorer(signal: AbortSignal) {
  const explorer = document.querySelector<HTMLElement>('[data-estate-explorer]');
  if (!explorer) return;

  const find = <T extends Element = HTMLElement>(selector: string) => explorer.querySelector<T>(selector)!;
  const findAll = (selector: string) => [...explorer.querySelectorAll<HTMLElement>(selector)];
  const canvasHost = find('[data-estate-canvas]');
  const panel = find('[data-estate-panel]');
  let selection: Selection = { house: houseInAddress(), view: 'street' };
  let modelState: ModelState = 'idle';
  let hasLookedAround = false;
  let viewer: EstateViewer | undefined;

  const housePanel = () => findAll('[data-house-panel]').find((element) => !element.hidden);
  const roomButtons = () => [...(housePanel()?.querySelectorAll<HTMLElement>('[data-room-name]') ?? [])];

  const render = () => {
    const { house, view, roomId } = selection;
    const floor = isFloor(view) ? view : undefined;

    find('[data-house-list]').hidden = Boolean(house);
    for (const element of findAll('[data-house-panel]')) {
      element.hidden = element.dataset.housePanel !== house?.unitNumber;
    }
    for (const element of findAll('[data-floor-panel]')) element.hidden = element.dataset.floorPanel !== floor;
    for (const element of findAll('[data-enter-house]')) element.hidden = Boolean(floor);
    for (const element of findAll('[data-needs-house]')) element.hidden = !house;
    for (const element of findAll('[data-view-switch] [data-view]')) {
      element.setAttribute('aria-pressed', String(element.dataset.view === view));
    }
    for (const element of findAll('[data-room]')) {
      element.setAttribute('aria-pressed', String(element.dataset.room === roomId));
    }

    find('[data-view-switch]').hidden = Boolean(roomId);
    find('[data-room-bar]').hidden = !roomId;
    if (roomId && floor) {
      find('[data-room-title]').textContent =
        roomButtons().find(({ dataset }) => dataset.room === roomId)?.dataset.roomName ?? '';
      find('[data-floor-name]').textContent = find(`[data-view-switch] [data-view="${floor}"]`).textContent!.trim();
    }

    explorer.dataset.state = modelState;
    explorer.dataset.view = roomId ? 'room' : view;
    const notice = roomId && modelState === 'ready' && !hasLookedAround ? 'room' : modelState;
    for (const element of findAll('[data-notice-for]')) element.hidden = element.dataset.noticeFor !== notice;
  };

  const select = (change: Partial<Selection>) => {
    const previous = selection;
    selection = { ...selection, ...change };
    render();
    viewer?.show(estateView(selection));
    if (selection.house === previous.house) return;

    rememberHouseInAddress(selection.house);
    panel.scrollTop = 0;
  };

  const showHouse = (house: House | undefined) => {
    select({ house, view: 'street', roomId: undefined });
    const isAboveViewport = explorer.getBoundingClientRect().top < 0;
    if (isAboveViewport) explorer.scrollIntoView();
  };
  const enterRoom = (roomId: string) => select({ view: floorOfRoom(roomId), roomId });
  const stepRoom = (step: number) => {
    const ids = roomButtons().map(({ dataset }) => dataset.room!);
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
      const loadingViewer = new EstateViewer(canvasHost, unitNotes(findAll('[data-status]')), {
        onHouse: showHouse,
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

  document.addEventListener(
    'click',
    ({ target }) => {
      const control = target instanceof Element && target.closest<HTMLElement>('[data-show-house]');
      if (control) showHouse(findHouse(control.dataset.showHouse!));
    },
    { signal },
  );

  explorer.addEventListener('click', ({ target }) => {
    const control = target instanceof Element && target.closest<HTMLElement | SVGElement>('button, [data-room]');
    if (!control) return;
    const { view, room, stepRoom: step, zoom } = control.dataset;
    if (view) select({ view: view as StageView, roomId: undefined });
    else if (room) enterRoom(room);
    else if (step) stepRoom(Number(step));
    else if (zoom) viewer?.zoom(Number(zoom));
    else if ('leaveRoom' in control.dataset) select({ roomId: undefined });
    else if ('showList' in control.dataset) showHouse(undefined);
    else if ('startModel' in control.dataset) startModel();
  });
  explorer.addEventListener('keydown', (event) => {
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
  window.addEventListener(
    'hashchange',
    () => {
      const house = houseInAddress();
      if (house) showHouse(house);
    },
    { signal },
  );

  render();
  if (canAffordModel()) whenIdle(startModel);
}

function estateView({ house, view, roomId }: Selection): EstateView {
  if (isFloor(view) && house) {
    return roomId ? { type: 'room', house, roomId } : { type: 'floor', house, floor: view };
  }
  const side: Side = view === 'garden' ? 'garden' : 'street';
  return house ? { type: 'house', house, side } : { type: 'estate', side };
}

function unitNotes(units: HTMLElement[]) {
  return Object.fromEntries(
    units.map(({ dataset }) => [dataset.showHouse!, STATUS_NOTES[dataset.status!] ?? '']),
  );
}

function houseInAddress() {
  return findHouse(location.hash.slice(1).toUpperCase());
}

function rememberHouseInAddress(house: House | undefined) {
  const hash = house ? `#${house.unitNumber.toLowerCase()}` : '';
  history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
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

function whenIdle(task: () => void) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(task, { timeout: 2000 });
  else setTimeout(task, 200);
}
