import type { Metadata } from "next";
import EulerApp from "../EulerApp";

export const metadata: Metadata = { title: "Borrow | Loki Finance on HashKey" };

export default function Page() {
  return <EulerApp mode="borrow" />;
}
