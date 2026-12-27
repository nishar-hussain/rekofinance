import type { Metadata } from "next";
import EulerApp from "../EulerApp";

export const metadata: Metadata = { title: "Dashboard | Reko Finance" };

export default function Page() {
  return <EulerApp mode="overview" />;
}
