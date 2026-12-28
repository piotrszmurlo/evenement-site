import type { ImageMetadata } from 'astro';
import cornerLandscape from '../../assets/estate/walk-corner-landscape.webp';
import cornerPortrait from '../../assets/estate/walk-corner-portrait.webp';
import middleLandscape from '../../assets/estate/walk-middle-landscape.webp';
import middlePortrait from '../../assets/estate/walk-middle-portrait.webp';
import type { HouseKind } from './houses';

/** Living rooms of the houses that aren't mirrored. */
export const walkPosters: Record<HouseKind, { landscape: ImageMetadata; portrait: ImageMetadata }> = {
  corner: { landscape: cornerLandscape, portrait: cornerPortrait },
  middle: { landscape: middleLandscape, portrait: middlePortrait },
};
