import type { Metadata } from "next";
import RiskWorkspace from "./RiskWorkspace";

export const metadata: Metadata = { title: "Advisory risk | Reko Finance" };
export default function RiskPage() { return <RiskWorkspace />; }
