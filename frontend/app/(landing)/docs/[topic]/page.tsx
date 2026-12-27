import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocsArticle from "../DocsArticle";
import GuideArticle from "../GuideArticle";
import { ARCHIVE_SLUGS } from "../catalog";
import { articles } from "../content";
import { GUIDE_PAGES, guideBySlug } from "../pages";

type Props = { params: Promise<{ topic: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return [
    ...GUIDE_PAGES.filter(({ slug }) => slug).map(({ slug }) => ({ topic: slug })),
    ...ARCHIVE_SLUGS.map((topic) => ({ topic })),
  ];
}

async function getTopic(params: Props["params"]) {
  const { topic } = await params;
  return topic;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = await getTopic(params);
  const guide = guideBySlug(topic);
  if (guide) return { title: `${guide.title} | Reko Finance Docs`, description: guide.description };
  const article = articles.find(({ slug }) => slug === topic);
  if (!article) return { title: "Reko Finance Docs" };
  return { title: `${article.title} | Reko Finance Docs`, description: article.summary };
}

export default async function TopicPage({ params }: Props) {
  const topic = await getTopic(params);
  const guide = guideBySlug(topic);
  if (guide) return <GuideArticle page={guide} />;

  const article = articles.find(({ slug }) => slug === topic);
  if (!article || !ARCHIVE_SLUGS.includes(topic as (typeof ARCHIVE_SLUGS)[number])) notFound();
  return <DocsArticle article={article} />;
}
