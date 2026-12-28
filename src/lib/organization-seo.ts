import { brand } from '../config/brand';
import type { DeveloperContact } from './content';
import { phoneHref } from './format';

const KRUPNIKI_VILLAGE_CENTER = {
  '@type': 'GeoCoordinates',
  latitude: 53.1307903,
  longitude: 23.0563949,
};

export function buildOrganizationJsonLd(
  developer: DeveloperContact,
  siteUrl: URL,
): Record<string, unknown>[] {
  const organizationId = new URL('/#organization', siteUrl).href;
  const telephone = phoneHref(developer.phone).replace('tel:', '');

  return [
    {
      '@type': 'WebSite',
      '@id': new URL('/#website', siteUrl).href,
      url: siteUrl.href,
      name: brand.name,
      inLanguage: 'pl-PL',
      publisher: { '@id': organizationId },
    },
    {
      '@type': 'RealEstateAgent',
      '@id': organizationId,
      name: developer.name,
      legalName: [developer.name, developer.legalForm].filter(Boolean).join(' '),
      description: brand.seoDescription,
      url: siteUrl.origin,
      telephone,
      email: developer.email,
      image: new URL(brand.ogImage.path, siteUrl).href,
      logo: new URL(brand.logoPath, siteUrl).href,
      address: {
        '@type': 'PostalAddress',
        streetAddress: developer.registeredAddress.street,
        addressLocality: developer.registeredAddress.city,
        addressRegion: 'podlaskie',
        postalCode: developer.registeredAddress.postalCode,
        addressCountry: 'PL',
      },
      geo: KRUPNIKI_VILLAGE_CENTER,
      areaServed: [
        { '@type': 'Place', name: 'Krupniki' },
        { '@type': 'City', name: 'Białystok' },
        { '@type': 'AdministrativeArea', name: 'województwo podlaskie' },
      ],
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'sales',
        telephone,
        email: developer.email,
        availableLanguage: ['pl', 'Polish'],
        areaServed: 'PL',
      },
      ...(developer.nip && { taxID: developer.nip, vatID: `PL${developer.nip}` }),
    },
  ];
}
