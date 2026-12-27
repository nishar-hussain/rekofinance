import type { Metadata } from "next";
import EulerApp from "../EulerApp";

export const metadata: Metadata = { title: "Leverage | Reko Finance" };

export default function Page() {
  return <EulerApp mode="leverage" />;
}
