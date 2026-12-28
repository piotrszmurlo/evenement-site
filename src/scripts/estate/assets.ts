import estate from '../../assets/estate/estate.glb?url';
import surroundings from '../../assets/estate/surroundings.glb?url';

const textures = import.meta.glob<string>('../../assets/estate/textures/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const modelUrls = { estate, surroundings };

export function textureUrl(name: string): string {
  const url = textures[`../../assets/estate/textures/${name}.webp`];
  if (!url) throw new Error(`Unknown estate texture "${name}"`);
  return url;
}
