import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/portal",
        "/account",
        "/notifications",
        "/api/",
        "/login",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
        "/apply/status",
        "/apply/submitted",
      ],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
