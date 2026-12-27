import type { Metadata } from "next";
import GuideArticle from "./GuideArticle";
import { guideBySlug } from "./pages";

export const metadata: Metadata = {
  title: "Introduction | Reko Finance Docs",
  description: "Reko Finance lends USDC against tokenized stocks with session-aware borrow limits.",
};

export default function DocsPage() {
  const page = guideBySlug("");
  if (!page) return null;
  return <GuideArticle page={page} />;
}
