import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.huginnhq.xyz";
  const now = new Date();

  const routes = [
    { path: "", priority: 1.0, changeFrequency: "daily" as const },
    { path: "/markets/", priority: 0.9, changeFrequency: "hourly" as const },
    { path: "/live/", priority: 0.9, changeFrequency: "hourly" as const },
    { path: "/for-markets/", priority: 0.8, changeFrequency: "weekly" as const },
    { path: "/docs/", priority: 0.8, changeFrequency: "weekly" as const },
    { path: "/portfolio/", priority: 0.6, changeFrequency: "daily" as const },
    { path: "/legal/", priority: 0.3, changeFrequency: "monthly" as const },
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
