import type { ImageMetadata } from 'astro';
import entrance from '../../assets/estate/renders/01-entrance.webp';
import frontDoor from '../../assets/estate/renders/02-front-door.webp';
import street from '../../assets/estate/renders/03-street.webp';
import gardens from '../../assets/estate/renders/04-gardens.webp';
import gardensEast from '../../assets/estate/renders/05-gardens-east.webp';
import aerial from '../../assets/estate/renders/06-aerial.webp';
import livingRoom from '../../assets/estate/renders/07-living-room.webp';
import kitchen from '../../assets/estate/renders/08-kitchen.webp';
import bedroom from '../../assets/estate/renders/09-bedroom.webp';
import frontRoom from '../../assets/estate/renders/10-front-room.webp';
import bathroom from '../../assets/estate/renders/11-bathroom.webp';
import type { Investment } from '../content';
import { cmsSlide, localSlide } from '../gallery';

const renders: [ImageMetadata, string][] = [
  [entrance, 'Wjazd na osiedle od strony ulicy'],
  [livingRoom, 'Salon z kuchnią, przykładowa aranżacja'],
  [kitchen, 'Kuchnia, przykładowa aranżacja'],
  [street, 'Domy z podjazdami od strony ulicy'],
  [bedroom, 'Sypialnia na piętrze, przykładowa aranżacja'],
  [aerial, 'Osiedle z lotu ptaka'],
  [gardensEast, 'Ogrody i elewacja od strony wschodniej'],
  [frontRoom, 'Pokój od strony ulicy, przykładowa aranżacja'],
  [gardens, 'Ogrody za domami'],
  [bathroom, 'Łazienka na piętrze, przykładowa aranżacja'],
  [frontDoor, 'Wejście i garaż domu narożnego'],
];

const COVER_POSITION = 2;

export async function estateSlides({ coverImage }: Investment) {
  const slides = await Promise.all(renders.map(([image, alt]) => localSlide(image, alt)));
  return coverImage
    ? slides.toSpliced(COVER_POSITION, 0, cmsSlide(coverImage, 'Domy od strony ogrodów'))
    : slides;
}
