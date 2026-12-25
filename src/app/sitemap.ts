import type { MetadataRoute } from "next";
import { db, isDbAvailable } from "@/lib/db";
import { fallbackDomains } from "@/lib/fallback-data";
import { loadBundles } from "@/lib/bundles";
import { bundlePath } from "@/lib/bundle-share";

const SITE_URL = "https://nizarrahme.com";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let domains: Array<{ slug: string; updatedAt: Date }> = [];

  if (isDbAvailable()) {
    try {
      domains = await db.domain.findMany({
        where: { status: "Available", legalReviewRequired: false },
        select: { slug: true, updatedAt: true },
      });
    } catch {
      // DB unavailable — fall back to bundled data
    }
  }

  if (domains.length === 0) {
    domains = fallbackDomains
      .filter((d) => d.status === "Available")
      .map((d) => ({ slug: d.slug, updatedAt: new Date(d.updatedAt) }));
  }

  // Bundle share pages: one per active bundle that still has live domains.
  let bundleEntries: MetadataRoute.Sitemap = [];
  if (isDbAvailable()) {
    try {
      const bundles = await loadBundles({ onlyActive: true });
      bundleEntries = bundles
        .filter((b) => b.domains.length > 0)
        .map((b) => ({
          url: `${SITE_URL}${bundlePath(b.name)}`,
          lastModified: new Date(),
          changeFrequency: "weekly" as const,
          priority: 0.8,
        }));
    } catch {
      // DB unavailable — skip bundle entries rather than break the sitemap
    }
  }

  // Each domain now has its own permalink for shareability + SEO.
  const domainEntries: MetadataRoute.Sitemap = domains.map((d) => ({
    url: `${SITE_URL}/d/${d.slug}`,
    lastModified: d.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/portfolio`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...domainEntries,
    ...bundleEntries,
  ];
}