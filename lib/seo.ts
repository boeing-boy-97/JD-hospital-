import type { Metadata } from 'next';

export const SITE_NAME = 'JD Hospital';
export const SITE_ALTERNATE_NAME = 'JD Hospital Official Website';
export const SITE_TITLE = 'JD Hospital | Official Hospital Website';
export const SITE_DESCRIPTION =
  'Official JD Hospital website featuring departments, specialists, facilities, health packages, emergency contacts, and appointment booking information.';
export const DEFAULT_OG_IMAGE = '/images/hero-consultation.jpg';
export const SITE_LOGO_PATH = '/brand/jd-hospital-logo.svg';
export const SITE_PHONE = '+91-712-400-7000';
export const SITE_EMAIL = 'care@jdhospital.in';
export const GOOGLE_SITE_VERIFICATION = 'ptYnnxOeGVJcXCOD6nBOUo0ROVXtXkpCQHZHIOsvLB0';

function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export function getSiteUrl(): string {
  return (
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeOrigin(process.env.APP_URL) ||
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeOrigin(process.env.VERCEL_URL) ||
    'http://localhost:3000'
  );
}

export function absoluteUrl(path = '/'): string {
  const base = getSiteUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return normalizedPath === '/' ? `${base}/` : `${base}${normalizedPath}`;
}

export function buildPageMetadata({
  title,
  description,
  path,
  type = 'website',
  image = DEFAULT_OG_IMAGE,
  imageAlt = 'Doctor consulting with a patient at JD Hospital',
  noindex = false,
  nofollow = false,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article';
  image?: string;
  imageAlt?: string;
  noindex?: boolean;
  nofollow?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const canonical = path.startsWith('/') ? path : `/${path}`;
  const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: noindex ? undefined : { canonical },
    robots: noindex
      ? { index: false, follow: !nofollow }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        },
    openGraph: {
      title: fullTitle,
      description,
      type,
      url: canonical,
      siteName: SITE_NAME,
      locale: 'en_IN',
      images: [
        {
          url: image,
          width: 1800,
          height: 1200,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [image],
    },
  };
}

export function buildWebSiteJsonLd() {
  const url = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${url}/#website`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAME,
    url: `${url}/`,
    inLanguage: 'en-IN',
    publisher: {
      '@id': `${url}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${url}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildOrganizationJsonLd() {
  const url = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalOrganization',
    '@id': `${url}/#organization`,
    name: SITE_NAME,
    url: `${url}/`,
    description: SITE_DESCRIPTION,
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl(SITE_LOGO_PATH),
    },
    image: absoluteUrl(DEFAULT_OG_IMAGE),
    telephone: SITE_PHONE,
    email: SITE_EMAIL,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: SITE_PHONE,
        contactType: 'customer service',
        availableLanguage: ['English', 'Hindi', 'Marathi'],
      },
    ],
  };
}
