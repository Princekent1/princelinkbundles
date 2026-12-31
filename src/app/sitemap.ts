import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://princelinkbundles.com";
  const pages = ["", "/networks", "/bundles/mtn", "/bundles/mashup", "/bundles/telecel", "/bundles/airteltigo", "/order-status", "/faq", "/terms", "/privacy", "/refund-policy"];
  return pages.map(p => ({ url: base + p, lastModified: new Date(), changeFrequency: "daily", priority: p === "" ? 1 : 0.8 }));
}
