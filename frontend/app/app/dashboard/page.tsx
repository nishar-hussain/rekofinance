import type { Metadata } from "next";
import EulerApp from "../EulerApp";

export const metadata: Metadata = { title: "Overview | Loki Finance on HashKey" };

export default function Page() {
  return <EulerApp mode="overview" />;
}
