import { loadEnvConfig } from "@next/env";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

function repoRoot(start: string) {
  let dir = start;
  for (let i = 0; i < 4; i++) {
    if (existsSync(resolve(dir, ".env")) && existsSync(resolve(dir, "frontend"))) return dir;
    dir = resolve(dir, "..");
  }
  return start;
}

function applyRootEnv(root: string) {
  const path = resolve(root, ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const split = trimmed.indexOf("=");
    if (split < 1) continue;
    const key = trimmed.slice(0, split);
    let value = trimmed.slice(split + 1);
    if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

const root = repoRoot(process.cwd());
loadEnvConfig(root, process.env.NODE_ENV !== "production", console, true);
applyRootEnv(root);

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/docs/regimes", destination: "/docs/market-status", permanent: true },
      { source: "/docs/router", destination: "/docs/borrowing-rules", permanent: true },
    ];
  },
};

export default nextConfig;
