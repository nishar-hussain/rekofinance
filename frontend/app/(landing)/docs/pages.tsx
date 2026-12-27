import Link from "next/link";
import type { ReactNode } from "react";
import { FaqList } from "./DocsChrome";

export type GuidePage = {
  slug: string;
  title: string;
  description: string;
  sections: Array<{ id: string; title: string; body: ReactNode }>;
};

const FAQ = [
  {
    q: "What is Reko Finance?",
    a: "Reko Finance is a lending market for tokenized US stocks. A wallet posts one stock as collateral and borrows USDT from a shared vault. The stock exposure stays in the position until the loan is closed.",
  },
  {
    q: "What do I hold when I use Reko?",
    a: "Supplied stock is held as shares of that stock’s collateral vault. Supplied USDT is held as shares of the USDT vault. A borrow creates USDT debt against the posted collateral. The workspace shows those balances after the wallet connects.",
  },
  {
    q: "Which asset can I borrow?",
    a: "USDT is the only borrowable asset. The five collateral markets are Tesla, NVIDIA, Invesco QQQ, SpaceX, and Alphabet. Each account uses one of those stocks at a time.",
  },
  {
    q: "Can I borrow against more than one stock?",
    a: "A new draw requires exactly one enabled collateral. Repay the open loan and withdraw that collateral before posting a different stock.",
  },
  {
    q: "How much USDT can I borrow?",
    a: "The borrow limit is the USDT value of the posted collateral multiplied by the session loan-to-value. The current session limits are 50% while the market is open, 46% in the extended session, 40% when the market is closed, and 35% on weekends and exchange holidays. Vault cash and the vault cap can lower the amount available.",
  },
  {
    q: "What happens outside regular US market hours?",
    a: "The borrow limit tightens after the regular session. Liquidation uses a separate 62.5% threshold. If price and debt stay the same, a session change does not by itself change health. A tighter limit can still block a new borrow.",
  },
  {
    q: "When can I withdraw collateral?",
    a: "Collateral stays locked while any USDT debt remains. Repay the loan in full, including interest accrued up to repayment, and then withdraw the collateral shares.",
  },
  {
    q: "How do supply and borrow rates work?",
    a: "Both rates are variable. They follow vault utilization on a linear kink model, with the slope increasing after 80% utilization. The workspace shows the current supply APR and borrow APR when vault state is available.",
  },
  {
    q: "Do I need a wallet?",
    a: "Yes. Supply, borrow, repay, and withdraw are wallet transactions. The landing example does not send a transaction. Gas is paid in the native token of the network the workspace is connected to.",
  },
  {
    q: "Which network does Reko use?",
    a: "Reko Finance is presented as live on Ink Mainnet. The wallet workspace in this build still connects to the configured HashKey Chain Testnet deployment, chain ID 133, until Ink vault addresses are configured. The network page describes that wallet setup.",
  },
  {
    q: "Is there a minimum borrow size?",
    a: "The vault rules do not publish a separate retail minimum in this interface. A draw still has to fit the session limit, available liquidity, and the vault cap, and the wallet has to hold enough of the asset being supplied.",
  },
  {
    q: "What can make a borrow fail?",
    a: "A borrow is blocked when the account is not eligible, more than one collateral is enabled, the keeper heartbeat is stale, the borrow price is too old, the session loan-to-value is zero, the amount exceeds the remaining limit, or the vault does not have enough liquidity.",
  },
  {
    q: "What happens if health falls below 1?",
    a: "When debt exceeds 62.5% of collateral value, the position can be liquidated under Euler’s liquidation rules. A lower session borrow limit is not the same thing as liquidation.",
  },
  {
    q: "Can I repay during a halt?",
    a: "Yes. A halt or a zero session limit blocks new borrowing. Repayment stays available, and collateral remains locked until the debt is fully repaid.",
  },
  {
    q: "Where is the formal model?",
    a: "The litepaper writes the collateral value, session limit, health factor, and utilization rules as numbered equations. The risk and session pages in these docs use the same limits.",
  },
];

export const GUIDE_PAGES: GuidePage[] = [
  {
    slug: "",
    title: "Introduction",
    description: "Reko Finance lends USDT against one tokenized stock and keeps the borrow limit tied to the US market session.",
    sections: [
      {
        id: "overview",
        title: "Overview",
        body: (
          <>
            <p>Reko Finance is a lending interface for tokenized stocks. A holder can post Tesla, NVIDIA, Invesco QQQ, SpaceX, or Alphabet as collateral and borrow USDT without selling that stock first.</p>
            <p>One USDT vault supplies the shared liquidity. Each stock has its own collateral vault. New borrowing follows the session loan-to-value for that stock, and liquidation uses a separate threshold.</p>
          </>
        ),
      },
      {
        id: "characteristics",
        title: "Core characteristics",
        body: (
          <ul>
            <li><strong>One collateral.</strong> A new loan uses one stock vault.</li>
            <li><strong>Shared USDT liquidity.</strong> Suppliers fund one debt vault used by every listed stock.</li>
            <li><strong>Session limits.</strong> Borrowing power is 50%, 46%, 40%, or 35% of collateral value, depending on the US session.</li>
            <li><strong>Separate liquidation line.</strong> Health uses a 62.5% threshold.</li>
            <li><strong>Wallet settlement.</strong> Supply, borrow, repay, and withdraw are wallet transactions.</li>
          </ul>
        ),
      },
      {
        id: "start",
        title: "Start here",
        body: (
          <p>
            Read <Link href="/docs/how-reko-works">How Reko Works</Link>, then the <Link href="/docs/frequently-asked-questions">FAQ</Link>. The formal model is in the <Link href="/litepaper">litepaper</Link>. Open the <Link href="/app">workspace</Link> to supply or borrow.
          </p>
        ),
      },
    ],
  },
  {
    slug: "how-reko-works",
    title: "How Reko Works",
    description: "The position moves through supply, collateral, borrow, repay, and withdraw.",
    sections: [
      {
        id: "flow",
        title: "Position flow",
        body: (
          <ol>
            <li>Supply one stock to its collateral vault.</li>
            <li>Enable that vault as collateral and authorize the USDT vault as controller.</li>
            <li>Borrow USDT up to the current session limit.</li>
            <li>Repay the USDT debt in full.</li>
            <li>Withdraw the collateral shares.</li>
          </ol>
        ),
      },
      {
        id: "supply-side",
        title: "USDT suppliers",
        body: <p>A supplier deposits USDT into the shared vault and receives vault shares. Interest accrues while borrowers use that liquidity. A withdrawal depends on cash still available in the vault.</p>,
      },
      {
        id: "borrow-side",
        title: "Stock borrowers",
        body: <p>A borrower keeps the stock exposure through collateral vault shares. The USDT draw is debt. The policy hook checks the draw before the vault releases liquidity.</p>,
      },
    ],
  },
  {
    slug: "frequently-asked-questions",
    title: "Frequently Asked Questions",
    description: "Short answers about collateral, USDT borrowing, session limits, and wallet use.",
    sections: [
      {
        id: "questions",
        title: "Questions",
        body: <FaqList items={FAQ} />,
      },
    ],
  },
  {
    slug: "borrowing",
    title: "Borrowing USDT",
    description: "A borrow draws USDT from the shared vault against one posted stock.",
    sections: [
      {
        id: "limit",
        title: "Borrow limit",
        body: <p>The limit equals collateral value times the session loan-to-value. Debt already open uses part of that limit. The litepaper states the same rule as equations (5.1) through (5.4).</p>,
      },
      {
        id: "checks",
        title: "Checks before a draw",
        body: <p>The account must be eligible, exactly one collateral must be enabled, the keeper report must be fresh, and the borrow price must be no more than one hour old. A halted market or a corporate action sets the borrow limit to zero.</p>,
      },
      {
        id: "liquidity",
        title: "Liquidity and caps",
        body: <p>The vault must hold enough USDT cash, and total borrows must stay within the vault cap. A request that passes the session limit can still fail if liquidity is short.</p>,
      },
    ],
  },
  {
    slug: "supplying",
    title: "Supplying USDT",
    description: "USDT deposits fund the shared vault and receive variable supply yield.",
    sections: [
      {
        id: "deposit",
        title: "Deposit and shares",
        body: <p>Supplying USDT mints vault shares. Those shares are the supplier’s claim on the vault. Borrowers draw from the same reserve, so supplier withdrawals depend on unused cash.</p>,
      },
      {
        id: "rate",
        title: "Supply rate",
        body: <p>The supply rate is variable and follows utilization. It is shown in the earn workspace when the vault can be read. Rates are not fixed for the life of a deposit.</p>,
      },
    ],
  },
  {
    slug: "sessions",
    title: "Market Sessions",
    description: "Borrowing power follows the US Eastern session of the posted stock.",
    sections: [
      {
        id: "limits",
        title: "Session limits",
        body: (
          <ul>
            <li>Open session: 50% loan-to-value.</li>
            <li>Extended session: 46% loan-to-value.</li>
            <li>Closed market: 40% loan-to-value.</li>
            <li>Weekend and exchange holidays: 35% loan-to-value.</li>
          </ul>
        ),
      },
      {
        id: "health",
        title: "What a session change does",
        body: <p>A tighter session lowers the amount that can be newly borrowed. With price and debt unchanged, health stays the same because liquidation uses the 62.5% threshold rather than the session loan-to-value.</p>,
      },
      {
        id: "halts",
        title: "Halts and corporate actions",
        body: <p>A halt or corporate action blocks new borrowing against that stock. Repayment remains available. Collateral stays locked until debt is repaid.</p>,
      },
    ],
  },
  {
    slug: "risk",
    title: "Risk and Liquidation",
    description: "Health compares debt with the liquidation value of the posted collateral.",
    sections: [
      {
        id: "health",
        title: "Health factor",
        body: <p>Health equals collateral value times 0.625, divided by USDT debt. A position can be liquidated when health is below 1. The session limit can be lower than 62.5% and still leave a previously opened loan healthy.</p>,
      },
      {
        id: "locked",
        title: "Locked collateral",
        body: <p>Collateral shares cannot be withdrawn or transferred while debt is outstanding. A full repay unlocks the shares.</p>,
      },
      {
        id: "prices",
        title: "Prices and gaps",
        body: <p>A fall in collateral value or an increase in debt can push health down even when the session has not changed. Price gaps can move a position toward liquidation between updates.</p>,
      },
    ],
  },
  {
    slug: "architecture",
    title: "Vault Architecture",
    description: "The debt vault, collateral vaults, connector, calendar, and policy hook form one lending path.",
    sections: [
      {
        id: "vaults",
        title: "Vaults",
        body: <p>The USDT vault is the debt and liquidity vault. Each stock vault holds collateral shares. Euler accounts for interest, debt, and liquidation. The Ethereum Vault Connector links the account to the vaults it has enabled.</p>,
      },
      {
        id: "policy",
        title: "Policy hook",
        body: <p>The borrow hook checks eligibility, collateral count, keeper freshness, price age, and the session limit. The same policy locks collateral withdrawals while debt remains.</p>,
      },
      {
        id: "calendar",
        title: "Calendar",
        body: <p>The market calendar assigns each stock a session state. The policy reads that state when it computes the borrow loan-to-value.</p>,
      },
    ],
  },
  {
    slug: "network",
    title: "Network and Wallet",
    description: "Wallet actions use the network configured for this workspace build.",
    sections: [
      {
        id: "product-network",
        title: "Product network",
        body: <p>Reko Finance is presented as live on Ink Mainnet. Ink Mainnet uses chain ID 57073 and ETH for gas.</p>,
      },
      {
        id: "workspace",
        title: "Current workspace",
        body: <p>This build’s wallet workspace still targets the configured HashKey Chain Testnet deployment, chain ID 133. Transactions on that deployment use testnet HSK. Connect the wallet to the network named in the workspace before supplying or borrowing.</p>,
      },
      {
        id: "actions",
        title: "Wallet actions",
        body: <p>The workspace can supply USDT, supply collateral, borrow, repay, and withdraw. Each action needs a connected wallet on the configured network. If no deployment is configured, the workspace asks for that configuration and offers the simulator.</p>,
      },
    ],
  },
  {
    slug: "archive",
    title: "Earlier Deployments",
    description: "Notes on the earlier BNB Chain deployment remain available for reference.",
    sections: [
      {
        id: "bnb",
        title: "BNB Chain archive",
        body: (
          <p>
            The earlier Aave deployment is documented separately. Start with the <Link href="/docs/deployment">BNB deployment record</Link>, then the archived pages for markets, oracle rules, borrowing rules, and liquidation.
          </p>
        ),
      },
    ],
  },
];

export function guideBySlug(slug: string) {
  return GUIDE_PAGES.find((page) => page.slug === slug);
}
