import EmblaCarousel from 'embla-carousel';

const MIN_SWIPE_PX = 50;

export function initInvestmentGallery(signal: AbortSignal) {
  const gallery = document.querySelector<HTMLElement>('[data-gallery]');
  const viewer = document.querySelector<HTMLDialogElement>('[data-gallery-viewer]');
  if (!gallery || !viewer) return;

  const slides = [...gallery.querySelectorAll<HTMLElement>('[data-full-size-src]')];
  const openViewer = initViewer(
    viewer,
    slides.map((slide) => slide.dataset.fullSizeSrc!),
    signal,
  );
  slides.forEach((slide, index) => slide.addEventListener('click', () => openViewer(index, slide)));

  initCarousel(gallery, signal);
}

function initCarousel(gallery: HTMLElement, signal: AbortSignal) {
  const viewport = gallery.querySelector<HTMLElement>('[data-carousel]')!;
  const previous = gallery.querySelector<HTMLButtonElement>('[data-carousel-prev]');
  const next = gallery.querySelector<HTMLButtonElement>('[data-carousel-next]');
  const counter = gallery.querySelector('[data-carousel-counter]');
  const thumbnailStrip = gallery.querySelector<HTMLElement>('[data-carousel-thumbnails]');
  const thumbnails = [...gallery.querySelectorAll<HTMLElement>('[data-carousel-thumbnails] button')];

  const carousel = EmblaCarousel(viewport, { align: 'start' });
  signal.addEventListener('abort', () => carousel.destroy());

  const showSelection = () => {
    const selected = carousel.selectedScrollSnap();
    pressOnly(thumbnails, selected);
    if (thumbnailStrip) centerInStrip(thumbnailStrip, thumbnails[selected]);
    if (counter) counter.textContent = `${selected + 1} / ${thumbnails.length}`;
    if (previous) previous.disabled = !carousel.canScrollPrev();
    if (next) next.disabled = !carousel.canScrollNext();
  };

  previous?.addEventListener('click', () => carousel.scrollPrev());
  next?.addEventListener('click', () => carousel.scrollNext());
  thumbnails.forEach((thumbnail, index) =>
    thumbnail.addEventListener('click', () => carousel.scrollTo(index)),
  );
  carousel.on('select', showSelection);
  carousel.on('reInit', showSelection);
  showSelection();
}

function initViewer(viewer: HTMLDialogElement, sources: string[], signal: AbortSignal) {
  const image = viewer.querySelector<HTMLImageElement>('[data-gallery-viewer-image]')!;
  const counter = viewer.querySelector('[data-viewer-counter]')!;
  const stage = viewer.querySelector<HTMLElement>('[data-viewer-stage]')!;
  const thumbnails = [...viewer.querySelectorAll('[data-viewer-thumbnails] button')];
  let current = 0;
  let opener: HTMLElement | undefined;

  const show = (index: number) => {
    current = (index + sources.length) % sources.length;
    image.src = sources[current];
    image.alt = `${current + 1}. zdjęcie inwestycji`;
    counter.textContent = `${current + 1} / ${sources.length}`;
    pressOnly(thumbnails, current);
    thumbnails[current].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };
  const showPrevious = () => show(current - 1);
  const showNext = () => show(current + 1);

  viewer.querySelector('[data-viewer-close]')?.addEventListener('click', () => viewer.close());
  viewer.querySelector('[data-viewer-prev]')?.addEventListener('click', showPrevious);
  viewer.querySelector('[data-viewer-next]')?.addEventListener('click', showNext);
  viewer.addEventListener('close', () => opener?.focus());
  thumbnails.forEach((thumbnail, index) => thumbnail.addEventListener('click', () => show(index)));

  document.addEventListener(
    'keydown',
    (event) => {
      if (!viewer.open) return;
      if (event.key === 'ArrowLeft') showPrevious();
      else if (event.key === 'ArrowRight') showNext();
      else return;
      event.preventDefault();
    },
    { signal },
  );

  onHorizontalSwipe(stage, { left: showNext, right: showPrevious });

  return (index: number, openedBy: HTMLElement) => {
    opener = openedBy;
    viewer.showModal();
    show(index);
  };
}

function centerInStrip(strip: HTMLElement, thumbnail: HTMLElement) {
  const stripBox = strip.getBoundingClientRect();
  const thumbnailBox = thumbnail.getBoundingClientRect();
  const offset = thumbnailBox.left + thumbnailBox.width / 2 - (stripBox.left + stripBox.width / 2);
  strip.scrollBy({ left: offset, behavior: 'smooth' });
}

function pressOnly(buttons: Element[], pressedIndex: number) {
  buttons.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === pressedIndex));
  });
}

function onHorizontalSwipe(target: HTMLElement, handlers: { left: () => void; right: () => void }) {
  let start: { x: number; y: number } | undefined;
  const cancel = () => {
    start = undefined;
  };

  target.addEventListener('pointerdown', (event) => {
    const isOnButton = event.target instanceof Element && event.target.closest('button');
    if (!isOnButton) start = { x: event.clientX, y: event.clientY };
  });
  target.addEventListener('pointerup', (event) => {
    if (!start) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    cancel();

    if (Math.abs(deltaX) < MIN_SWIPE_PX || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    if (deltaX < 0) handlers.left();
    else handlers.right();
  });
  target.addEventListener('pointercancel', cancel);
  target.addEventListener('pointerleave', cancel);
}
