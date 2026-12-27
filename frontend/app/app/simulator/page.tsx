import type { Metadata } from "next";
import DemoApp from "../components/DemoApp";

export const metadata: Metadata = {
  title: "Reko Finance simulator",
  description: "Demo UI for Reko Finance. Runs on mocked data. Not live, no transactions are sent.",
};

export default function AppPage() {
  return <DemoApp />;
}
