"use client";

import { useState } from "react";
import { IconCopy } from "./LandingIcons";

const CODE = `const vault = getContract({
  address: debtVault,
  abi: vaultAbi,
  client,
});

await vault.write.borrow([amount, account]);`;

export default function IntegrationCode() {
  const [label, setLabel] = useState("Copy code");

  async function copy() {
    try {
      await navigator.clipboard.writeText(CODE);
      setLabel("Copied");
    } catch {
      setLabel("Select and copy the code below");
    }
  }

  return (
    <div className="ll-code-window">
      <div className="ll-code-top">
        <span>borrow.ts</span>
        <button type="button" onClick={() => void copy()} aria-live="polite">
          <IconCopy /> {label}
        </button>
      </div>
      <pre><code>{CODE}</code></pre>
      <p>Point the client at the configured vault network. Every borrow still passes the vault policy hook.</p>
    </div>
  );
}
