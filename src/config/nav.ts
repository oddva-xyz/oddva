import { BRAND } from "@/config/brand";

export const NAV = [
  { href: "/markets", label: "Markets" },
  { href: "/preview", label: "Preview" },
  { href: "/create", label: "Create" },
  { href: "/price", label: "Price" },
] as const;

export const NAV_MORE = [
  { href: "/mine", label: "My stakes" },
  { href: "/rules", label: "Rules" },
  { href: "/api-docs", label: "API" },
  { href: "/token", label: BRAND.symbol },
] as const;

/** Every public route, for the sitemap. */
export const ROUTES = ["/", "/markets", "/preview", "/create", "/price", "/mine", "/rules", "/api-docs", "/token"] as const;
