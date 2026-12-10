"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { usePathname } from "next/navigation";
import { useAccount } from "wagmi";
import { networks, repoUrl } from "@/lib/env";
import { useNetwork } from "@/lib/network";
import { Logo } from "./Logo";

/*
  nav-mega (tasteskill sections-library.md): one fixed, opaque bar on the page's .wrap. Links are plain <a>
  (full page loads) so the landing page always starts the design kit's scripts fresh. system.js owns the
  phone sheet: the toggle's icon is raw HTML so React never fights system.js over its children.
*/

const bars =
  '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

const demoStore = process.env.NEXT_PUBLIC_DEMO_MERCHANT;
const words = [
  ...(demoStore ? [{ href: "/store/" + demoStore, match: ["/store", "/receipts"], label: "Store" }] : []),
  { href: "/merchant", match: ["/merchant"], label: "Merchants" },
  { href: "/lender", match: ["/lender"], label: "Lenders" },
  { href: "/docs", match: ["/docs"], label: "Docs" },
];

function Chevron() {
  return (
    <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The wallet as the bar's second action: a plain word, RainbowKit's modals behind it. */
function Wallet() {
  return (
    <ConnectButton.Custom>
      {({ account, chain, mounted, openConnectModal, openAccountModal, openChainModal }) => {
        const ready = mounted;
        if (!ready || !account || !chain)
          return (
            <button type="button" className="nav__link nav__wallet" onClick={openConnectModal} aria-hidden={!ready}>
              Connect wallet
            </button>
          );
        if (chain.unsupported)
          return (
            <button type="button" className="nav__link nav__wallet is-warn" onClick={openChainModal}>
              Switch network
            </button>
          );
        return (
          <button type="button" className="nav__link nav__wallet" onClick={openAccountModal} title={account.address}>
            <span className="nav__dot" aria-hidden="true" />
            {account.displayName}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}

export function Header() {
  const pathname = usePathname();
  const { isConnected, chainId } = useAccount();
  const { net, select, switchingTo, switchError } = useNetwork();
  const wrongNetwork = isConnected && chainId !== net.chain.id && !switchingTo;

  return (
    <>
      <header className="nav">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">
            Skip to content
          </a>
          <a className="nav__logo" href="/" aria-label="Advance home">
            <Logo />
            Advance
          </a>
          <nav className="nav__links" aria-label="Main">
            <div className="nav__item">
              <a className="nav__link" href="/#how">
                Product <Chevron />
              </a>
              <button className="nav__expand" type="button" aria-label="Show Product links" aria-expanded="false">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <div className="nav__menu">
                <div className="wrap grid">
                  <div className="menu-col span-3">
                    <p className="t-label">Merchants</p>
                    <a href="/docs#checkout">
                      Checkout<span>Gasless tUSD8 payments</span>
                    </a>
                    <a href="/docs#underwriting">
                      Underwriting<span>How each offer is priced</span>
                    </a>
                    <a href="/docs#collection">
                      Collection<span>A share of each sale repays</span>
                    </a>
                  </div>
                  <div className="menu-col span-3">
                    <p className="t-label">Lenders</p>
                    <a href="/#ledger">
                      Advance ledger<span>Every advance and repayment</span>
                    </a>
                    <a href="/#cap">
                      On-chain limits<span>The caps the vault enforces</span>
                    </a>
                    <a href="/docs#default">
                      Default and recovery<span>What happens after the term</span>
                    </a>
                  </div>
                  <a className="menu-card span-3 start-10" href="/merchant#redteam">
                    <div className="panel">
                      <div className="stage stage--fade-b">
                        <div className="at-corner" style={{ ["--ax" as string]: "24px", ["--ay" as string]: "24px" }}>
                          <div className="ui ui-panel menu-revert">
                            <span className="menu-revert__k">accept(offer × 10)</span>
                            <span className="menu-revert__v">ExceedsVolumeCap</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <span className="t-card">Red-team test</span>
                    <span className="t-small muted">A 10× offer, rejected on-chain</span>
                  </a>
                </div>
              </div>
            </div>
            {words.map((w) => (
              <div className="nav__item" key={w.href}>
                <a className="nav__link" href={w.href} aria-current={w.match.some((m) => pathname.startsWith(m)) ? "page" : undefined}>
                  {w.label}
                </a>
              </div>
            ))}
            {process.env.NEXT_PUBLIC_REPO_URL && (
              <div className="nav__item">
                <a className="nav__link" href={repoUrl} target="_blank" rel="noreferrer">
                  Source
                </a>
              </div>
            )}
          </nav>
          <div className="nav__actions">
            {networks.length > 1 && (
              <div className="net-switch" role="radiogroup" aria-label="Network">
                {networks.map((n) => (
                  <button
                    key={n.key}
                    type="button"
                    role="radio"
                    aria-checked={n.key === net.key}
                    disabled={Boolean(switchingTo)}
                    title={`${n.chain.name} · chain ${n.chain.id}`}
                    onClick={() => select(n.key)}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            )}
            <Wallet />
            <a className="btn btn--primary" href="/merchant#offer">
              Check my offer
            </a>
          </div>
          <button
            className="nav__toggle"
            type="button"
            aria-expanded="false"
            aria-label="Menu"
            dangerouslySetInnerHTML={{ __html: bars }}
          />
        </div>
      </header>
      {(switchingTo || switchError || wrongNetwork) && (
        <div className="net-banner" role={switchingTo ? "status" : "alert"}>
          <div className="wrap">
            {switchingTo ? (
              <span>
                Confirm the switch to <strong>{switchingTo.chain.name}</strong> in your wallet. If no window opened, click the
                wallet icon in your browser toolbar.
              </span>
            ) : switchError ? (
              <span>{switchError}</span>
            ) : (
              <>
                <span>
                  Your wallet is on another network. This app is set to{" "}
                  <strong>
                    {net.chain.name} ({net.chain.id})
                  </strong>
                  .
                </span>
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => select(net.key)}>
                  Switch network
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
