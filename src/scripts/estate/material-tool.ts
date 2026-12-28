import { findHouse } from '../../lib/estate/houses';
import { surfaces } from '../../lib/estate/materials';
import type { EstateView } from './viewer';

const house = findHouse('SP1')!;
const VIEWS: Record<string, EstateView> = {
  estate: { type: 'estate', side: 'street' },
  house: { type: 'house', house, side: 'street' },
  garden: { type: 'house', house, side: 'garden' },
  room: { type: 'room', house, roomId: '0.4' },
};

export async function initMaterialTool(signal: AbortSignal) {
  const tool = document.querySelector<HTMLElement>('[data-material-tool]');
  if (!tool) return;

  const { EstateViewer } = await import('./viewer');
  if (signal.aborted) return;
  const viewer = new EstateViewer(tool.querySelector<HTMLElement>('[data-estate-canvas]')!, {}, {
    onHouse: () => {},
    onRoom: () => {},
  });
  signal.addEventListener('abort', () => viewer.dispose());

  const viewButtons = [...tool.querySelectorAll<HTMLElement>('[data-tool-view]')];
  const show = (name: string) => {
    viewer.show(VIEWS[name]);
    for (const button of viewButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.toolView === name));
    }
  };
  const isIndoors = () =>
    viewButtons.some(({ dataset, ariaPressed }) => dataset.toolView === 'room' && ariaPressed === 'true');

  await viewer.ready;
  tool.dataset.state = 'ready';
  tool.querySelector<HTMLElement>('[data-tool-notice]')!.hidden = true;
  show('house');

  viewButtons.forEach((button) => button.addEventListener('click', () => show(button.dataset.toolView!)));
  tool.addEventListener('change', ({ target }) => {
    if (!(target instanceof HTMLInputElement)) return;
    const surface = surfaces[target.name];
    viewer.setSurface(surface, surface.options[target.value]);
    const isFloorSurface = target.name === 'floor';
    if (isFloorSurface !== isIndoors()) show(isFloorSurface ? 'room' : 'house');
  });
  tool.querySelector('[data-copy-materials]')!.addEventListener('click', async ({ currentTarget }) => {
    const button = currentTarget as HTMLButtonElement;
    const choices = [...tool.querySelectorAll<HTMLInputElement>('input:checked')];
    const settings = Object.fromEntries(choices.map(({ name, value }) => [name, value]));
    await navigator.clipboard.writeText(JSON.stringify(settings, null, 2));
    button.textContent = 'Skopiowano';
  });
}
