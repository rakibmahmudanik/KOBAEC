import type { MetadataRoute } from "next";

import { prisma } from "@/lib/prisma";
import { SITE } from "@/lib/seo/metadata";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = [
    "/",
    "/about",
    "/members",
    "/policies",
    "/news",
    "/verify",
    "/apply",
    "/contact",
  ];

  const dynamicEntries: { path: string; updated?: Date }[] = [];

  try {
    const [committeeCount, agencies, policies, news] = await Promise.all([
      prisma.executivePosition.count({
        where: { isActive: true, deletedAt: null },
      }),
      prisma.agency.findMany({
        where: {
          deletedAt: null,
          isPubliclyListed: true,
          membershipId: { not: null },
          status: { in: ["ACTIVE", "SUSPENDED", "EXPIRED"] },
        },
        select: { slug: true, updatedAt: true },
      }),
      prisma.policy.findMany({
        where: {
          deletedAt: null,
          isPublic: true,
          versions: { some: { status: "PUBLISHED" } },
        },
        select: { slug: true, updatedAt: true },
      }),
      prisma.announcement.findMany({
        where: {
          deletedAt: null,
          isPublic: true,
          publishedAt: { not: null, lte: new Date() },
        },
        select: { slug: true, updatedAt: true, publishedAt: true },
      }),
    ]);

    if (committeeCount > 0) {
      dynamicEntries.push({ path: "/executive-committee" });
    }
    for (const agency of agencies) {
      dynamicEntries.push({
        path: `/members/${agency.slug}`,
        updated: agency.updatedAt,
      });
    }
    for (const policy of policies) {
      dynamicEntries.push({
        path: `/policies/${policy.slug}`,
        updated: policy.updatedAt,
      });
    }
    for (const post of news) {
      dynamicEntries.push({
        path: `/news/${post.slug}`,
        updated: post.updatedAt ?? post.publishedAt ?? undefined,
      });
    }
  } catch {
    // Fallback to fixed public routes if database is unreachable during static generation.
  }

  return [
    ...fixed.map((path) => ({ path, updated: undefined as Date | undefined })),
    ...dynamicEntries,
  ].map((entry) => ({
    url: new URL(entry.path, SITE.url).toString(),
    lastModified: entry.updated,
  }));
}
