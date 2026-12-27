"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { DOC_NAV, docHref } from "./catalog";

export function DocsSearch() {
  const [query, setQuery] = useState("");
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return DOC_NAV.filter((item) => item.title.toLowerCase().includes(needle));
  }, [query]);

  return (
    <div className="xd-search">
      <label>
        <span className="xd-sr">Search docs</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search"
        />
      </label>
      {matches.length > 0 && (
        <ul>
          {matches.map((item) => (
            <li key={item.slug || "introduction"}>
              <Link href={docHref(item.slug)} onClick={() => setQuery("")}>{item.title}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DocsSidebar() {
  const pathname = usePathname();
  let lastGroup = "";

  const renderLinks = () => {
    lastGroup = "";
    return DOC_NAV.map((item) => {
      const group = item.group && item.group !== lastGroup ? item.group : "";
      if (item.group) lastGroup = item.group;
      const href = docHref(item.slug);
      const current = pathname === href;
      return (
        <div key={item.slug || "introduction"}>
          {group && <p className="xd-group">{group}</p>}
          <Link href={href} aria-current={current ? "page" : undefined}>{item.title}</Link>
        </div>
      );
    });
  };

  return (
    <>
      <nav className="xd-sidebar xd-sidebar-desktop" aria-label="Documentation">{renderLinks()}</nav>
      <details className="xd-sidebar-mobile">
        <summary>Browse docs</summary>
        <nav aria-label="Documentation">{renderLinks()}</nav>
      </details>
    </>
  );
}

export function CopyPage({ title }: { title: string }) {
  const [label, setLabel] = useState("Copy");

  async function copy() {
    const text = `${title}\n\n${document.getElementById("docs-main")?.innerText ?? ""}`;
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied");
    } catch {
      setLabel("Copy failed");
    }
  }

  return (
    <button className="xd-copy" type="button" onClick={() => void copy()}>{label}</button>
  );
}

export function FaqList({ items }: { items: Array<{ q: string; a: string }> }) {
  return (
    <div className="xd-faq">
      {items.map((item) => (
        <details key={item.q}>
          <summary>{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  );
}
