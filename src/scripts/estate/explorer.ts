import { findHouse, type House } from '../../lib/estate/houses';
import { initEstateStage } from './stage';

const STATUS_NOTES: Record<string, string> = { reserved: 'rezerwacja', sold: 'sprzedany' };

export function initEstateExplorer(signal: AbortSignal) {
  const explorer = document.querySelector<HTMLElement>('[data-estate-explorer]');
  if (!explorer) return;

  const houseList = explorer.querySelector<HTMLElement>('[data-house-list]')!;
  const housePanels = [...explorer.querySelectorAll<HTMLElement>('[data-house-panel]')];
  const houseButtons = [...explorer.querySelectorAll<HTMLElement>('[data-show-house]')];

  const showHouse = (house: House | undefined) => {
    stage.select({ house });
    rememberHouseInAddress(house);
    explorer.querySelector('[data-estate-panel]')!.scrollTop = 0;
    const startsAboveViewport = explorer.getBoundingClientRect().top < 0;
    if (startsAboveViewport) explorer.scrollIntoView();
  };

  const stage = initEstateStage(explorer, signal, {
    initial: { house: houseInAddress(), view: 'street' },
    unitNotes: Object.fromEntries(
      houseButtons.map(({ dataset }) => [dataset.showHouse!, STATUS_NOTES[dataset.status!] ?? '']),
    ),
    onHouse: showHouse,
    onChange: ({ house }) => {
      houseList.hidden = Boolean(house);
      for (const panel of housePanels) panel.hidden = panel.dataset.housePanel !== house?.unitNumber;
    },
  });

  houseButtons.forEach((button) =>
    button.addEventListener('click', () => showHouse(findHouse(button.dataset.showHouse!))),
  );
  explorer
    .querySelectorAll('[data-show-list]')
    .forEach((button) => button.addEventListener('click', () => showHouse(undefined)));
  if (houseInAddress()) explorer.scrollIntoView({ behavior: 'instant' });
  window.addEventListener(
    'hashchange',
    () => {
      const house = houseInAddress();
      if (!house) return;
      showHouse(house);
      explorer.scrollIntoView();
    },
    { signal },
  );
}

function houseInAddress() {
  return findHouse(location.hash.slice(1).toUpperCase());
}

function rememberHouseInAddress(house: House | undefined) {
  const hash = house ? `#${house.unitNumber.toLowerCase()}` : '';
  history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
}
