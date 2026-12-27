import Link from "next/link";
import { CopyPage } from "./DocsChrome";
import { DOC_NAV, docHref } from "./catalog";
import type { GuidePage } from "./pages";

export default function GuideArticle({ page }: { page: GuidePage }) {
  const index = DOC_NAV.findIndex((item) => item.slug === page.slug);
  const previous = DOC_NAV[index - 1];
  const next = DOC_NAV[index + 1];

  return (
    <>
      <main className="xd-main" id="docs-main" tabIndex={-1}>
        <p className="xd-updated">Last updated December 27, 2026</p>
        <div className="xd-heading">
          <h1>{page.title}</h1>
          <CopyPage title={page.title} />
        </div>
        <p className="xd-lead">{page.description}</p>
        <div className="xd-prose">
          {page.sections.map((section) => (
            <section key={section.id} id={section.id}>
              {page.slug === "frequently-asked-questions" ? null : <h2>{section.title}</h2>}
              {section.body}
            </section>
          ))}
        </div>
        <nav className="xd-pager" aria-label="Adjacent articles">
          {previous ? <Link href={docHref(previous.slug)}><small>Previous</small>{previous.title}</Link> : <span />}
          {next ? <Link href={docHref(next.slug)}><small>Next</small>{next.title}</Link> : <span />}
        </nav>
      </main>
      <nav className="xd-outline" aria-label="On this page">
        <p>On this page</p>
        {page.sections.map((section) => (
          <a key={section.id} href={`#${section.id}`}>{section.title}</a>
        ))}
      </nav>
    </>
  );
}
