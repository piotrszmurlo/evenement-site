export function onEachPage(setup: (signal: AbortSignal) => void) {
  const run = () => {
    const page = new AbortController();
    document.addEventListener('astro:before-swap', () => page.abort(), { once: true });
    setup(page.signal);
  };

  run();
  document.addEventListener('astro:after-swap', run);
}
