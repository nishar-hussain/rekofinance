export type DocLink = { slug: string; title: string; group?: string };

export const DOC_NAV: DocLink[] = [
  { slug: "", title: "Introduction" },
  { slug: "how-reko-works", title: "How Reko Works" },
  { slug: "frequently-asked-questions", title: "Frequently Asked Questions" },
  { slug: "borrowing", title: "Borrowing USDC", group: "Overview" },
  { slug: "supplying", title: "Supplying USDC", group: "Overview" },
  { slug: "sessions", title: "Market Sessions", group: "Overview" },
  { slug: "risk", title: "Risk and Liquidation", group: "Overview" },
  { slug: "architecture", title: "Vault Architecture", group: "Reference" },
  { slug: "network", title: "Network and Wallet", group: "Reference" },
  { slug: "archive", title: "Earlier Deployments", group: "Reference" },
];

export const ARCHIVE_SLUGS = [
  "deployment",
  "markets",
  "market-status",
  "oracle",
  "borrowing-rules",
  "liquidation",
  "development",
  "roadmap",
] as const;

export const docHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

export function docTitle(slug: string) {
  return DOC_NAV.find((item) => item.slug === slug)?.title ?? "Documentation";
}
