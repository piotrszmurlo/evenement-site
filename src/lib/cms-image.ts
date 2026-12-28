const BASEHUB_ASSET_HOST = 'assets.basehub.com';

interface CmsImageOptions {
  quality?: number;
  format?: 'avif' | 'jpeg';
}

/** Some social-media scrapers can't decode AVIF. */
export const SOCIAL_IMAGE_FORMAT: CmsImageOptions = { format: 'jpeg', quality: 80 };

export function cmsImage(
  url: string,
  width: number,
  { quality = 75, format = 'avif' }: CmsImageOptions = {},
): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.hostname !== BASEHUB_ASSET_HOST) return url;

  parsed.searchParams.set('width', String(width));
  parsed.searchParams.set('quality', String(quality));
  parsed.searchParams.set('format', format);
  return parsed.href;
}

export function cmsImageSrcset(url: string, widths: number[]): string | undefined {
  if (cmsImage(url, widths[0]) === url) return undefined;
  return widths.map((width) => `${cmsImage(url, width)} ${width}w`).join(', ');
}
