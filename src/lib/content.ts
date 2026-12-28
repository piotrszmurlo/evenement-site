import { basehub } from 'basehub';
import { basehubConfig } from './basehub-config.mjs';
import type { RichTextNode } from './basehub-rich-text';

const SALES_STATUSES = ['active', 'ended'] as const;
const UNIT_STATUSES = ['available', 'reserved', 'sold'] as const;

export type SalesStatus = (typeof SALES_STATUSES)[number];
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export interface PriceHistoryEntry {
  validFrom: string;
  totalPrice: number;
  pricePerM2: number;
}

export interface Unit {
  unitNumber: string;
  status: UnitStatus;
  usableAreaM2: number;
  plotAreaM2: number;
  rooms: number;
  description: string;
  floorPlanUrl?: string;
  currentPrice: PriceHistoryEntry;
  priceHistory: PriceHistoryEntry[];
}

export interface Investment {
  name: string;
  slug: string;
  summary: string;
  description: RichTextNode[];
  locationAddress: string;
  mapEmbedUrl?: string;
  mapLink?: string;
  prospectusUrl?: string;
  salesStatus: SalesStatus;
  gallery: string[];
  coverImage?: string;
  units: Unit[];
}

export interface PostalAddress {
  street: string;
  postalCode: string;
  city: string;
}

export interface DeveloperContact {
  name: string;
  phone: string;
  email: string;
  legalForm?: string;
  nip?: string;
  regon?: string;
  registeredAddress: PostalAddress;
  salesOfficeAddress: PostalAddress;
}

interface SiteContent {
  homepageGallery: string[];
  developer: DeveloperContact;
  investments: Investment[];
}

const IMAGE_URL = { url: true } as const;

const CMS_ADDRESS = {
  city: true,
  street: true,
  buildingNumber: true,
  unitNumber: true,
  postalCode: true,
} as const;

const SITE_CONTENT_QUERY = {
  content: {
    homepageImage1: IMAGE_URL,
    homepageImage2: IMAGE_URL,
    homepageImage3: IMAGE_URL,
    homepageImage4: IMAGE_URL,
    homepageImage5: IMAGE_URL,
    developer: {
      name: true,
      phone: true,
      email: true,
      legalForm: true,
      nip: true,
      regon: true,
      registeredAddress: CMS_ADDRESS,
      salesOfficeAddress: CMS_ADDRESS,
    },
    investments: {
      items: {
        name: true,
        slug: true,
        summary: true,
        description: { json: { content: true } },
        locationAddress: true,
        mapEmbedUrl: true,
        mapLink: true,
        prospectusFile: { url: true },
        salesStatus: true,
        gallery: { items: { image: IMAGE_URL } },
        units: {
          items: {
            unitNumber: true,
            status: true,
            usableAreaM2: true,
            plotAreaM2: true,
            rooms: true,
            description: true,
            floorPlanFile: { url: true },
            priceHistory: {
              items: {
                validFrom: true,
                pricePerM2: true,
                baseTotalPrice: true,
              },
            },
          },
        },
      },
    },
  },
} as const;

type CmsContent = Awaited<ReturnType<typeof queryCmsContent>>;
type CmsDeveloper = CmsContent['developer'];
type CmsInvestment = CmsContent['investments']['items'][number];
type CmsUnit = CmsInvestment['units']['items'][number];

let siteContent: Promise<SiteContent> | undefined;

export async function getHomepageGallery(): Promise<string[]> {
  return (await getSiteContent()).homepageGallery;
}

export async function getDeveloperContact(): Promise<DeveloperContact> {
  return (await getSiteContent()).developer;
}

export async function getInvestments(): Promise<Investment[]> {
  return (await getSiteContent()).investments;
}

function getSiteContent(): Promise<SiteContent> {
  siteContent ??= loadSiteContent();
  return siteContent;
}

async function loadSiteContent(): Promise<SiteContent> {
  const content = await queryCmsContent();
  const errors = new ContentErrors();
  const investments = content.investments.items.map((investment, index) =>
    toInvestment(investment, `investments[${index}]`, errors),
  );
  errors.requireUnique('investments[].slug', investments.map(({ slug }) => slug));
  errors.throwIfAny();

  return {
    homepageGallery: [
      content.homepageImage1,
      content.homepageImage2,
      content.homepageImage3,
      content.homepageImage4,
      content.homepageImage5,
    ].flatMap((image) => image?.url || []),
    developer: toDeveloperContact(content.developer),
    investments,
  };
}

async function queryCmsContent() {
  const config = basehubConfig({
    BASEHUB_URL: import.meta.env.BASEHUB_URL,
    BASEHUB_TEAM: import.meta.env.BASEHUB_TEAM,
    BASEHUB_REPO: import.meta.env.BASEHUB_REPO,
    BASEHUB_TOKEN: import.meta.env.BASEHUB_TOKEN,
    BASEHUB_REF: import.meta.env.BASEHUB_REF,
  });

  if (!config) {
    throw new Error(
      'BaseHub credentials are missing. Set BASEHUB_URL, or BASEHUB_TEAM and BASEHUB_REPO, plus BASEHUB_TOKEN if needed.',
    );
  }

  const { content } = await basehub(config).query(SITE_CONTENT_QUERY);
  return content;
}

function toDeveloperContact(developer: CmsDeveloper): DeveloperContact {
  return {
    name: developer.name,
    phone: developer.phone,
    email: developer.email,
    legalForm: optionalText(developer.legalForm),
    nip: optionalText(developer.nip),
    regon: optionalText(developer.regon),
    registeredAddress: toPostalAddress(developer.registeredAddress),
    salesOfficeAddress: toPostalAddress(developer.salesOfficeAddress),
  };
}

function toPostalAddress(address: CmsDeveloper['registeredAddress' | 'salesOfficeAddress']): PostalAddress {
  const { street, buildingNumber, unitNumber, postalCode, city } = address;
  const building = [buildingNumber, unitNumber?.trim()].filter(Boolean).join('/');

  return { street: `${street} ${building}`, postalCode, city };
}

function toInvestment(investment: CmsInvestment, path: string, errors: ContentErrors): Investment {
  errors.requireText(`${path}.name`, investment.name);
  errors.requireText(`${path}.slug`, investment.slug);
  errors.requireText(`${path}.summary`, investment.summary);
  errors.requireText(`${path}.locationAddress`, investment.locationAddress);
  errors.requireOneOf(`${path}.salesStatus`, investment.salesStatus, SALES_STATUSES);

  const description: RichTextNode[] = investment.description.json.content ?? [];
  if (description.length === 0) errors.add(`${path}.description must contain rich text content.`);

  const gallery = investment.gallery.items.map(({ image }) => image.url);
  if (gallery.length === 0) {
    console.warn(`[content] Investment "${investment.slug}" has no gallery images`);
  }

  return {
    name: investment.name,
    slug: investment.slug,
    summary: investment.summary,
    description,
    locationAddress: investment.locationAddress,
    mapEmbedUrl: optionalText(investment.mapEmbedUrl),
    mapLink: optionalText(investment.mapLink),
    prospectusUrl: investment.prospectusFile?.url,
    salesStatus: investment.salesStatus,
    gallery,
    coverImage: gallery[0],
    units: investment.units.items.map((unit, index) =>
      toUnit(unit, `${path}.units[${index}]`, errors),
    ),
  };
}

function toUnit(unit: CmsUnit, path: string, errors: ContentErrors): Unit {
  errors.requireText(`${path}.unitNumber`, unit.unitNumber);
  errors.requireText(`${path}.description`, unit.description);
  errors.requireOneOf(`${path}.status`, unit.status, UNIT_STATUSES);
  errors.requirePositive(`${path}.usableAreaM2`, unit.usableAreaM2);
  errors.requirePositive(`${path}.plotAreaM2`, unit.plotAreaM2);
  errors.requirePositive(`${path}.rooms`, unit.rooms);

  const priceHistory = unit.priceHistory.items
    .map((entry, index) => {
      const entryPath = `${path}.priceHistory[${index}]`;
      errors.requireDate(`${entryPath}.validFrom`, entry.validFrom);
      errors.requirePositive(`${entryPath}.pricePerM2`, entry.pricePerM2);
      errors.requirePositive(`${entryPath}.baseTotalPrice`, entry.baseTotalPrice);

      return {
        validFrom: entry.validFrom,
        totalPrice: entry.baseTotalPrice,
        pricePerM2: entry.pricePerM2,
      };
    })
    .sort((left, right) => Date.parse(right.validFrom) - Date.parse(left.validFrom));

  if (priceHistory.length === 0) errors.add(`${path}.priceHistory must contain at least one entry.`);

  return {
    unitNumber: unit.unitNumber,
    status: unit.status,
    usableAreaM2: unit.usableAreaM2,
    plotAreaM2: unit.plotAreaM2,
    rooms: unit.rooms,
    description: unit.description,
    floorPlanUrl: unit.floorPlanFile?.url,
    currentPrice: priceHistory[0],
    priceHistory,
  };
}

function optionalText(value: string | null): string | undefined {
  return value?.trim() || undefined;
}

class ContentErrors {
  readonly #messages: string[] = [];

  add(message: string) {
    this.#messages.push(message);
  }

  requireText(path: string, value: string | null) {
    if (!value?.trim()) this.add(`${path} is required.`);
  }

  requirePositive(path: string, value: number | null) {
    if (!value || value < 0) this.add(`${path} must be a positive number.`);
  }

  requireDate(path: string, value: string | null) {
    if (Number.isNaN(Date.parse(value ?? ''))) this.add(`${path} must be a valid date.`);
  }

  requireOneOf(path: string, value: string, allowed: readonly string[]) {
    if (!allowed.includes(value)) this.add(`${path} must be one of: ${allowed.join(', ')}.`);
  }

  requireUnique(path: string, values: string[]) {
    if (new Set(values).size !== values.length) this.add(`${path} must be unique.`);
  }

  throwIfAny() {
    if (this.#messages.length === 0) return;
    throw new Error(`Invalid BaseHub content:\n- ${this.#messages.join('\n- ')}`);
  }
}
