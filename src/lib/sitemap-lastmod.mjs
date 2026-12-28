import { basehub } from 'basehub';
import { basehubConfig } from './basehub-config.mjs';

/**
 * BaseHub does not bubble `_sys.lastModifiedAt` up from nested blocks: a new
 * price-history entry leaves its unit and investment timestamps unchanged.
 */
const SYS = { _sys: { lastModifiedAt: true } };

const LASTMOD_QUERY = {
  content: {
    ...SYS,
    developer: SYS,
    investments: {
      ...SYS,
      items: {
        slug: true,
        ...SYS,
        gallery: { ...SYS, items: SYS },
        units: {
          ...SYS,
          items: {
            ...SYS,
            gallery: { ...SYS, items: SYS },
            priceHistory: { ...SYS, items: SYS },
          },
        },
      },
    },
  },
};

/**
 * @param {Record<string, string | undefined>} env
 * @returns {Promise<(pathname: string) => string | undefined>}
 */
export async function loadSitemapLastmod(env) {
  const config = basehubConfig(env);
  if (!config) return () => undefined;

  const { content } = await basehub(config).query(LASTMOD_QUERY);
  const byPath = new Map();

  const investmentDates = content.investments.items.map((investment) => {
    const date = newest(collectSys(investment));
    byPath.set(`/inwestycje/${investment.slug}/`, date);
    return date;
  });

  const listingDate = newest([content.investments._sys.lastModifiedAt, ...investmentDates]);
  byPath.set('/inwestycje/', listingDate);
  byPath.set('/', newest([content._sys.lastModifiedAt, listingDate]));
  byPath.set('/kontakt/', newest(collectSys(content.developer)));

  return (pathname) => byPath.get(pathname);
}

function collectSys(node, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) collectSys(child, out);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '_sys') out.push(value?.lastModifiedAt);
      else collectSys(value, out);
    }
  }
  return out;
}

function newest(dates) {
  const valid = dates.filter(Boolean).sort();
  return valid.at(-1);
}
