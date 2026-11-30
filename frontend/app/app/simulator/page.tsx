import type { Metadata } from "next";
import DemoApp from "../components/DemoApp";

export const metadata: Metadata = {
  title: "Loki Finance simulator",
  description: "Demo UI for the Loki Finance draft. Runs on mocked data. Not live, no transactions are sent.",
};

export default function AppPage() {
  return <DemoApp />;
}
