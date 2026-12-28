import materials from '../../data/estate-materials.json';

export interface SurfaceOption {
  label?: string;
  /** Tints the texture. Defaults to the material's color in estate.glb. */
  color?: string;
  roughness?: number;
  metalness?: number;
  texture?: string;
  /** Real-world size of one texture repeat. */
  tileSizeM?: number;
  /** Shows the standing-seam ribs modelled on the roof. */
  seams?: boolean;
}

export interface Surface {
  label: string;
  /** Material names in estate.glb. */
  materials: string[];
  /** Texture repeat size the model's UVs were made for; untextured materials use one metre. */
  modelTileSizeM?: number;
  selected: string;
  options: Record<string, SurfaceOption>;
}

export const surfaces: Record<string, Surface> = materials.surfaces;
export const fixedMaterials: Record<string, SurfaceOption> = materials.fixed;
