import type { MetadataRoute } from 'next';
import {
  getArticles,
  getDoctors,
  getHospitals,
  getJobs,
  getPackages,
  getSpecialties,
} from '@/lib/repositories';
import { getSiteUrl } from '@/lib/seo';

const staticPaths = [
  { path: '', priority: 1.0, changeFrequency: 'weekly' as const },
  { path: '/doctors', priority: 0.9, changeFrequency: 'weekly' as const },
  { path: '/hospitals', priority: 0.9, changeFrequency: 'weekly' as const },
  { path: '/specialties', priority: 0.9, changeFrequency: 'weekly' as const },
  { path: '/book-appointment', priority: 0.9, changeFrequency: 'weekly' as const },
  { path: '/emergency', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/health-packages', priority: 0.8, changeFrequency: 'weekly' as const },
  { path: '/health-library', priority: 0.8, changeFrequency: 'weekly' as const },
  { path: '/services', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/centres-of-excellence', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/support-services', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/home-healthcare', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/clinics', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/videos', priority: 0.7, changeFrequency: 'weekly' as const },
  { path: '/patient-stories', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/careers', priority: 0.7, changeFrequency: 'weekly' as const },
  { path: '/about', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/contact', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/insurance', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/international-patients', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/news-events', priority: 0.6, changeFrequency: 'weekly' as const },
  { path: '/press-releases', priority: 0.5, changeFrequency: 'monthly' as const },
  { path: '/research', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/downloads', priority: 0.5, changeFrequency: 'monthly' as const },
  { path: '/corporate', priority: 0.5, changeFrequency: 'monthly' as const },
  { path: '/privacy-policy', priority: 0.3, changeFrequency: 'yearly' as const },
  { path: '/terms', priority: 0.3, changeFrequency: 'yearly' as const },
  { path: '/disclaimer', priority: 0.3, changeFrequency: 'yearly' as const },
  { path: '/cookie-policy', priority: 0.3, changeFrequency: 'yearly' as const },
  { path: '/accessibility', priority: 0.3, changeFrequency: 'yearly' as const },
  { path: '/image-credits', priority: 0.3, changeFrequency: 'yearly' as const },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const [doctors, hospitals, specialties, packages, articles, jobs] = await Promise.all([
    getDoctors(),
    getHospitals(),
    getSpecialties(),
    getPackages(),
    getArticles(),
    getJobs(),
  ]);

  const now = new Date();

  return [
    ...staticPaths.map((item) => ({
      url: item.path ? `${base}${item.path}` : `${base}/`,
      lastModified: now,
      changeFrequency: item.changeFrequency,
      priority: item.priority,
    })),
    ...doctors.map((d) => ({
      url: `${base}/doctors/${d.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...hospitals.map((h) => ({
      url: `${base}/hospitals/${h.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.85,
    })),
    ...specialties.map((s) => ({
      url: `${base}/specialties/${s.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...packages.map((p) => ({
      url: `${base}/health-packages/${p.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    ...articles.map((a) => ({
      url: `${base}/health-library/${a.slug}`,
      lastModified: a.published_at ? new Date(a.published_at) : now,
      changeFrequency: 'monthly' as const,
      priority: 0.75,
    })),
    ...jobs.map((j) => ({
      url: `${base}/careers/${j.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ];
}
