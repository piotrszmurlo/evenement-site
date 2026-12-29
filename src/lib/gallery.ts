import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { cmsImage, cmsImageSrcset } from './cms-image';
import type { Investment } from './content';
import { investmentImageAlt } from './investment-seo';

export interface GallerySlide {
  src: string;
  srcset?: string;
  fullSize: string;
  thumbnail: string;
  alt: string;
}

export function cmsGallery(investment: Investment): GallerySlide[] {
  return investment.gallery.map((url, index) =>
    cmsSlide(url, investmentImageAlt(investment, `zdjęcie ${index + 1}`)),
  );
}

export function cmsSlide(url: string, alt: string): GallerySlide {
  return {
    src: cmsImage(url, 1920),
    srcset: cmsImageSrcset(url, [768, 1280, 1920, 2560]),
    fullSize: cmsImage(url, 2400),
    thumbnail: cmsImage(url, 480),
    alt,
  };
}

export async function localSlide(image: ImageMetadata, alt: string): Promise<GallerySlide> {
  const [slide, thumbnail] = await Promise.all([
    getImage({ src: image, widths: [768, 1280, image.width] }),
    getImage({ src: image, width: 480 }),
  ]);
  return {
    src: slide.src,
    srcset: slide.srcSet.attribute,
    fullSize: slide.src,
    thumbnail: thumbnail.src,
    alt,
  };
}
