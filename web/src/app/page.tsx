import type { CSSProperties } from "react";
import { repoUrl } from "@/lib/env";
import { LiveStats } from "@/components/LiveStats";
import { Logo } from "@/components/Logo";
import { LiveGlass } from "@/components/LiveGlass";
import { FlowStrip } from "@/components/FlowStrip";
import "./home.css";

/*
  type: software (page type software, site-kind software)
  deal: hero centred · palette teal-on-paper · type funnel · radius sharp · nav-mega · footer-dark · close-word ·
        rhythm surface-pairs (#cap) · buttons tonal · mark wordmark · effect painterly-landscape (hero window) ·
        no scroll moment (the owner preferred cards); live fluted glass behind the receipts and the test run (LiveGlass.tsx)
  sections size to their content (the owner asked for no full-screen gaps): hero · #flow · #how · #questions · #ledger · #limits · #cap · footer
*/

const demoMerchant = process.env.NEXT_PUBLIC_DEMO_MERCHANT;
const v = (vars: Record<string, string>) => vars as CSSProperties;

const Arrow = () => (
  <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path className="m-arrow__stem" d="M1 6h8" />
    <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
  </svg>
);

const sales = [
  ["0x91c4…2e07", "Coffee beans", "2.00", "10:42"],
  ["0x3be0…a1f9", "Filter coffee", "1.50", "10:31"],
  ["0x5d72…08c3", "Espresso", "1.00", "10:12"],
  ["0xe81a…77b2", "Filter coffee", "1.50", "09:58"],
  ["0x91c4…2e07", "Espresso", "1.00", "09:40"],
];

const advances: [string, string, "Active" | "Repaid" | "Defaulted"][] = [
  ["0x7a3e…c419", "5.00", "Active"],
  ["0x4c18…e2d5", "3.50", "Repaid"],
  ["0xb06f…19a7", "2.10", "Active"],
  ["0x2d9a…7f30", "4.20", "Repaid"],
  ["0xf37c…0b64", "1.40", "Defaulted"],
  ["0x8e21…c5d9", "5.00", "Repaid"],
  ["0x15ab…6e02", "2.80", "Active"],
  ["0xc7d4…a318", "3.00", "Repaid"],
  ["0x60e9…4fb1", "4.60", "Repaid"],
  ["0x9b52…d07e", "1.90", "Active"],
  ["0x3f86…21ca", "2.40", "Repaid"],
];

/* the open advance: principal 5.00 + fee 0.30, 10% of each sale; these twelve collections sum to 1.80 */
const collections = [
  ["Coffee beans", "2.00", "0.20", "10:42"],
  ["Filter coffee", "1.50", "0.15", "10:31"],
  ["Espresso", "1.00", "0.10", "10:12"],
  ["Coffee beans", "2.00", "0.20", "09:58"],
  ["Filter coffee", "1.50", "0.15", "09:40"],
  ["Filter coffee", "1.50", "0.15", "09:21"],
  ["Espresso", "1.00", "0.10", "09:05"],
  ["Coffee beans", "2.00", "0.20", "08:47"],
  ["Espresso", "1.00", "0.10", "08:30"],
  ["Espresso", "1.00", "0.10", "08:12"],
  ["Filter coffee", "1.50", "0.15", "07:55"],
  ["Coffee beans", "2.00", "0.20", "07:41"],
];

/* the demo merchant's real sales on Aevum testnet: before the advance, while repaying, after payoff */
const flowRows = [
  { step: "1", when: "Before the advance", what: "Seeded sale", gross: "0.25", stamp: "No advance", toMerchant: "0.25", toLender: "0.00", merchant: "100", lender: "0", tx: "0xf7a9ca781e83cdc54f4e6e881c7315ef990d37e909cf11e26c0e6bbf8e17540d" },
  { step: "2", when: "While repaying", what: "Espresso", gross: "1.00", stamp: "Repaying", toMerchant: "0.85", toLender: "0.15", merchant: "85", lender: "15", tx: "0xc64f30a0c52146a96dfd31c08d7927688fda4bcc7be18ae0dace9a70653ce89b" },
  { step: "3", when: "After payoff", what: "Espresso", gross: "1.00", stamp: "Paid off", toMerchant: "1.00", toLender: "0.00", merchant: "100", lender: "0", tx: "0x2aeb94bb1edb0bdf10b644a93ca5db994670ccae0441cae5abe339a6c0983858" },
];

const tests = [
  ["TypedData.t.sol", "1 test", "9ms"],
  ["AdvanceVault.t.sol", "4 tests", "10ms"],
  ["Lifecycle.t.sol", "5 tests", "224ms"],
  ["RevenueRouter.t.sol", "6 tests", "224ms"],
  ["Checkout.t.sol", "11 tests", "224ms"],
  ["AdvanceInvariants.t.sol", "1 test", "2.10s"],
];

/* lucide line icons, 18px at a 1.5 stroke */
const icons = {
  who: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  cost: "M19 5 5 19M6.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M17.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
  slow: "M22 17l-8.5-8.5-5 5L2 7M16 17h6v-6",
  test: "M10 2v7.5a2 2 0 0 1-.2.9L4.7 20.6a1 1 0 0 0 .9 1.4h12.8a1 1 0 0 0 .9-1.4l-5.1-10.2a2 2 0 0 1-.2-.9V2M8.5 2h7M7 16h10",
};
const questions: [string, string, keyof typeof icons][] = [
  ["Who can get an advance?", "Registered merchants with 3 or more distinct payers in 6 hours, no open advance and no past default.", "who"],
  ["What does an advance cost?", "One fixed fee, at most 12% of the principal, shown before you accept. Early repayment costs the same.", "cost"],
  ["What if merchants sell less?", "Repayment slows with sales. After the term, anyone can mark it in default, and checkout keeps collecting.", "slow"],
  ["Are the advances real money?", "No. Advance runs on the QDay Aevum testnet with tUSD8 test tokens from the faucet.", "test"],
];

const Tick = () => (
  <svg className="ui-term__tick" viewBox="0 0 16 16" aria-hidden="true">
    <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />
  </svg>
);

export default function Home() {
  return (
    <>
    <main id="top">
      <section className="hero hero--centred" data-enter aria-labelledby="hero-h">
        <div className="wrap">
          <div className="hero-text">
            <div className="hero__c">
              <p className="hero-notice">Live on the QDay Aevum testnet, chain 44005</p>
              <h1 id="hero-h">Stablecoin merchant cash advances</h1>
              <p className="hero__lead">
                Your checkout sales become your credit file. Take up to 5 tUSD8 today; 10 to 30% of each later sale repays
                it, then stops.
              </p>
              <div className="btn-row">
                <a className="btn btn--primary" href="/merchant#offer">
                  Check my offer
                  <Arrow />
                </a>
                {demoMerchant ? (
                  <a className="btn btn--secondary" href={"/store/" + demoMerchant}>
                    Try the demo store
                  </a>
                ) : (
                  <a className="btn btn--secondary" href="/docs">
                    Read the docs
                  </a>
                )}
              </div>
            </div>
            <div
              className="hero__window"
              data-fx="painterly-landscape"
              data-fx-seed="7"
              role="img"
              aria-label="The Advance merchant console offering a 5.00 tUSD8 advance, capped on-chain at 5.00"
            >
              <div className="ly-piece d-win ui ui-win" aria-hidden="true">
                <div className="d-win__bar">
                  <span className="d-win__dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>
                    <b>Merchant console</b> · 0x7a3e…c419
                  </span>
                  <span className="sp" />
                  <span>QDay Aevum · tUSD8</span>
                </div>
                <div className="d-win__body">
                  <div className="sales">
                    <div className="q">Sales · last 6 hours</div>
                    {sales.slice(0, 4).map(([payer, item, amount, time], i) => (
                      <div className={"t" + (i === 0 ? " is-on" : "")} key={payer + time}>
                        <i>{payer.slice(2, 4)}</i>
                        <b>{payer}</b>
                        <time>{time}</time>
                        <span>
                          {item} · {amount} tUSD8
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="convo">
                    <div className="d-chat" data-ly-steps="900">
                      <div className="d-msg d-msg--me">What can I borrow against these sales?</div>
                      <div className="d-tool" data-step>
                        Reading 12.50 tUSD8 of sales from 4 payers
                      </div>
                      <div className="d-offer" data-step>
                        <b>5.00 tUSD8 advance</b>
                        <span>Fee 0.30 · 10% of each sale · 48 hours</span>
                        <small>Capped on-chain at 5.00 · signed for 15 minutes</small>
                      </div>
                      <div className="acts" data-step>
                        <span>Accept advance</span>
                        <span>Decline</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="flow" aria-labelledby="flow-h">
        <div className="wrap">
          <div className="grid flow-top">
            <h2 id="flow-h" className="span-6" data-reveal>
              Three real sales on Aevum testnet
            </h2>
            <p className="t-lead span-5 start-8" data-reveal>
              One merchant, recorded on-chain. The checkout split each sale while the advance was open, then stopped the
              moment it was repaid.
            </p>
          </div>
          <div className="glass" data-live-fx="fluted-glass" data-fx-params='{"ribWidth":30,"speed":0.09,"distortion":0.6,"highlight":0.22}' data-fx-seed="11">
            <ol className="slips" data-reveal-group>
              {flowRows.map((r) => (
                <li key={r.tx} className="slip" data-reveal data-reveal-repeat>
                  <span className="slip__slot" aria-hidden="true" />
                  <div className="slip__paper">
                    <p className="slip__brand">
                      <Logo size={18} />
                      <span>Advance receipt</span>
                      <span className="slip__no">#{r.step}</span>
                    </p>
                    <p className="slip__meta">{r.when}</p>
                    <FlowStrip
                      id={r.step}
                      toMerchant={r.toMerchant}
                      toLender={r.toLender}
                      split={r.lender !== "0"}
                      delay={(Number(r.step) - 1) * 1.4}
                    />
                    <div className="slip__line">
                      <span>{r.what}</span>
                      <b>{r.gross}</b>
                    </div>
                    <div className="slip__split">
                      <svg className="ring" viewBox="0 0 64 64" aria-hidden="true">
                        <circle className="ring__track" cx="32" cy="32" r="26" pathLength="100" transform="rotate(-90 32 32)" />
                        <circle className="ring__m" cx="32" cy="32" r="26" pathLength="100" transform="rotate(-90 32 32)" style={{ ["--to" as string]: r.merchant }} />
                        <circle className="ring__l" cx="32" cy="32" r="26" pathLength="100" transform="rotate(-90 32 32)" style={{ ["--to" as string]: r.lender, ["--at" as string]: r.merchant }} />
                        <text x="32" y="36" textAnchor="middle">
                          {r.lender}%
                        </text>
                      </svg>
                      <dl>
                        <div>
                          <dt>To merchant</dt>
                          <dd>{r.toMerchant}</dd>
                        </div>
                        <div className="is-lender">
                          <dt>To lender</dt>
                          <dd>{r.toLender}</dd>
                        </div>
                      </dl>
                    </div>
                    <p className={"slip__stamp" + (r.lender !== "0" ? " is-split" : "")}>{r.stamp}</p>
                    <a className="slip__tx" href={"https://explorer-test.qday.info/tx/" + r.tx} target="_blank" rel="noreferrer">
                      tx {r.tx.slice(0, 8)}…{r.tx.slice(-6)}
                    </a>
                  </div>
                </li>
              ))}
            </ol>
            <LiveStats />
          </div>
        </div>
      </section>

      <section className="section" id="how" aria-labelledby="how-h">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <h2 id="how-h">An advance in 3 steps</h2>
          </div>
          <div className="grid steps" data-reveal-group>
            <article className="card card--row span-4 m-nolift" data-reveal>
              <span className="step-num">1</span>
              <h3>Sell through the checkout</h3>
              <p>Each paid order adds to your credit file: volume, payment count and distinct payers.</p>
              <div className="panel">
                <div className="stage stage--fade-b">
                  <div className="at-rise fit" style={v({ "--ax": "32px", "--ay": "36px", "--fit-max": "320px" })}>
                    <div className="ui ui-panel mini mini--sales" data-ly-steps="700">
                      <div className="mini__head">
                        <b>Credit file</b>
                        <span>12.50 tUSD8 · 4 payers</span>
                      </div>
                      {sales.map(([payer, item, amount, time], i) => (
                        <div className={"mini__row" + (i === 0 ? " is-new" : "")} data-step={i < 3 ? "" : undefined} key={payer + time}>
                          <span>{item}</span>
                          <span className="mini__who">{payer}</span>
                          <b>{amount}</b>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </article>
            <article className="card card--row span-4 m-nolift" data-reveal>
              <span className="step-num">2</span>
              <h3>Accept a signed offer</h3>
              <p>The underwriter signs principal, fee, split and term. You accept in one transaction.</p>
              <div className="panel">
                <div className="stage stage--fade-b">
                  <div className="at-rise fit" style={v({ "--ax": "32px", "--ay": "36px", "--fit-max": "300px" })}>
                    <div className="ui ui-panel mini mini--offer">
                      <div className="mini__head">
                        <b>Offer</b>
                        <span>Signed · 15 minutes</span>
                      </div>
                      <p className="mini__amt">5.00 tUSD8</p>
                      <dl>
                        <div>
                          <dt>Fee</dt>
                          <dd>0.30</dd>
                        </div>
                        <div>
                          <dt>Split</dt>
                          <dd>10% of each sale</dd>
                        </div>
                        <div>
                          <dt>Term</dt>
                          <dd>48 hours</dd>
                        </div>
                      </dl>
                      <span className="mini__btn">Accept advance</span>
                    </div>
                  </div>
                </div>
              </div>
            </article>
            <article className="card card--row span-4 m-nolift" data-reveal>
              <span className="step-num">3</span>
              <h3>Repay from each sale</h3>
              <p>Checkout sends your split to the vault and stops at the exact amount owed.</p>
              <div className="panel">
                <div className="stage stage--fade-b">
                  <div className="at-rise fit" style={v({ "--ax": "32px", "--ay": "36px", "--fit-max": "300px" })}>
                    <div className="ui ui-panel mini mini--split">
                      <div className="mini__head">
                        <b>Sale · Coffee beans</b>
                        <span>2.00 tUSD8</span>
                      </div>
                      <div className="mini__bar" aria-hidden="true">
                        <i style={{ flex: 9 }} />
                        <i style={{ flex: 1 }} />
                      </div>
                      <div className="mini__legend">
                        <span>
                          To you <b>1.80</b>
                        </span>
                        <span className="is-vault">
                          To the vault <b>0.20</b>
                        </span>
                      </div>
                      <div className="mini__repaid">
                        <span>Repaid</span>
                        <b>1.80 of 5.30</b>
                      </div>
                      <div className="mini__progress" aria-hidden="true">
                        <i style={{ width: "34%" }} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="questions" aria-labelledby="questions-h">
        <div className="wrap">
          <div className="questions-head" data-reveal>
            <h2 id="questions-h">Questions</h2>
            <a className="link" href="/docs#underwriting">
              Read how offers are priced
            </a>
          </div>
          <div className="qa-grid" data-reveal-group>
            {questions.map(([q, a, icon]) => (
              <article className="qa" key={q} data-reveal>
                <span className="qa__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="18" height="18">
                    <path d={icons[icon]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <h3>{q}</h3>
                <p>{a}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section" id="ledger" aria-labelledby="ledger-h">
        <div className="wrap">
          <div className="grid">
            <h2 id="ledger-h" className="span-5" data-reveal>
              Every advance on one ledger
            </h2>
            <div className="span-6 start-7 ledger-intro" data-reveal>
              <p className="t-lead">
                Pick an advance to see its terms and each sale that paid it down. Collection ends at principal plus fee.
              </p>
              <a className="link" href="/lender">
                See the lender vault
              </a>
            </div>
          </div>
          <div className="ui app fill" data-reveal role="img" aria-label="The Advance ledger: eleven advances, one open with 1.80 of 5.30 tUSD8 repaid">
            <div className="app__pane app__pane--list" aria-hidden="true">
              <div className="ledger ui ui-ledger">
                <div className="ledger__bar">
                  <b>Advances</b>
                  <span className="ledger__filter">
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M2.5 4h11M4.5 8h7M6.5 12h3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                    11 merchants
                  </span>
                </div>
                <div className="ledger__cols">
                  <span>Merchant</span>
                  <span>Principal</span>
                  <span>Status</span>
                </div>
                {advances.map(([who, principal, status], i) => (
                  <div className={"ledger__row" + (i === 0 ? " is-on" : "")} key={who}>
                    <span className="ledger__who">{who}</span>
                    <span>{principal}</span>
                    <span className={"chip chip--" + status.toLowerCase()}>{status}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="app__pane app__pane--open" aria-hidden="true">
              <div className="lien ui ui-lien">
                <div className="lien__head">
                  <div>
                    <b>0x7a3e…c419</b>
                    <span>Active · matures in 31 hours</span>
                  </div>
                  <span className="chip chip--active">Active</span>
                </div>
                <div className="lien__progress">
                  <div className="lien__nums">
                    <b>1.80</b>
                    <span>of 5.30 tUSD8 repaid</span>
                  </div>
                  <div className="lien__track">
                    <i style={{ width: "34%" }} />
                  </div>
                </div>
                <dl className="lien__terms">
                  <div>
                    <dt>Principal</dt>
                    <dd>5.00</dd>
                  </div>
                  <div>
                    <dt>Fee</dt>
                    <dd>0.30</dd>
                  </div>
                  <div>
                    <dt>Split</dt>
                    <dd>10%</dd>
                  </div>
                  <div>
                    <dt>Term</dt>
                    <dd>48 hours</dd>
                  </div>
                </dl>
                <div className="lien__list" data-ly-steps="800">
                  <div className="lien__cols">
                    <span>Sale</span>
                    <span>Gross</span>
                    <span>To vault</span>
                    <span>Time</span>
                  </div>
                  {collections.map(([item, gross, toVault, time], i) => (
                    <div className="lien__row" data-step={i < 2 ? "" : undefined} key={time}>
                      <span>{item}</span>
                      <span>{gross}</span>
                      <b>{toVault}</b>
                      <time>{time}</time>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="limits" aria-labelledby="limits-h">
        <div className="wrap">
          <div className="grid limits">
            <div className="span-5 split-copy" data-reveal>
              <h2 id="limits-h">Advance caps every offer</h2>
              <p className="t-lead">
                The underwriter proposes terms and the server clamps them to policy. The vault still rejects anything over its
                limits, even an offer signed with the real underwriter key.
              </p>
              <ul className="facts">
                <li>Principal: at most half of 6-hour sales, and 5 tUSD8</li>
                <li>Fee: at most 12% of the principal</li>
                <li>Split: 10 to 30% of each sale, for up to 48 hours</li>
              </ul>
              <a className="link" href="/merchant#redteam">
                Run the red-team test
              </a>
            </div>
            <div className="span-6 start-7 guard" data-reveal role="img" aria-label="The red-team run: a 15.00 tUSD8 offer signed with the real underwriter key is rejected by the vault with ExceedsVolumeCap against a 1.50 tUSD8 cap">
              <div className="guard__step">
                <span className="guard__n">1</span>
                <div>
                  <b>Offer signed</b>
                  <span>Real underwriter key, signature valid</span>
                </div>
                <code>15.00 tUSD8</code>
              </div>
              <div className="guard__step">
                <span className="guard__n">2</span>
                <div>
                  <b>Vault reads its policy</b>
                  <span>50% of 3.00 tUSD8 in trailing sales</span>
                </div>
                <code>cap 1.50</code>
              </div>
              <div className="guard__step is-result">
                <span className="guard__n">3</span>
                <div>
                  <b>Rejected on-chain</b>
                  <span>accept() reverts before any tUSD8 moves</span>
                </div>
                <code>ExceedsVolumeCap</code>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="section ground-surface"
        id="cap"
        aria-labelledby="cap-h"
      >
        <div className="wrap">
          <div className="grid">
            <div className="span-5 split-copy" data-reveal>
              <h2 id="cap-h">28 contract tests cover every limit</h2>
              <p className="t-lead">
                Unit tests hit each policy bound and revert path. Fuzz tests run 1,000 cases each, and the invariant suite runs
                256 random sequences of 64 calls against the vault's books.
              </p>
              <a className="link" href="/docs#collection">
                Read how repayment works
              </a>
            </div>
            <div className="span-7 start-6 glass glass--term" data-reveal data-ui-pause-host data-live-fx="fluted-glass" data-fx-params='{"ribWidth":26,"speed":0.07,"distortion":0.55,"highlight":0.2}' data-fx-seed="23">
              <div className="term-stage">
                <div className="term-slot" data-ui-loop>
                  <div className="ui ui-panel ui-term" data-ui="terminal-run" aria-label="make test: 28 contract tests pass" role="img">
                    <div className="ui-term__head">
                      <span className="ui-dots" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="ui-term__title">advance/contracts</span>
                      <span className="ui-meta">zsh</span>
                      <span className="ui-spacer" />
                      <span className="ui-chip ui-chip--plain ui-term__branch">main</span>
                    </div>
                    <div className="ui-term__screen" data-term-screen>
                      <div className="ui-term__track" data-term-track>
                        <div className="ui-term__ln ui-term__cmd">
                          <span className="ui-term__cwd">
                            ~/<span className="ui-term__up">advance/</span>contracts
                          </span>
                          <span className="ui-term__sig">$</span>
                          <span className="ui-term__typed" data-term-cmd>
                            make test
                          </span>
                        </div>
                        <div className="ui-term__ln ui-term__meter" data-term-out data-term-meter>
                          <span className="ui-term__bar" style={v({ "--p": "1" })}>
                            <i />
                          </span>
                          <span className="ui-term__count" data-term-count>
                            6 of 6 files
                          </span>
                        </div>
                        {tests.map(([file, n, t]) => (
                          <div className="ui-term__ln ui-term__log" data-term-out data-term-step key={file}>
                            <Tick />
                            <span className="ui-term__path">{file}</span>
                            <span className="ui-term__n">{n}</span>
                            <span className="ui-term__t">{t}</span>
                          </div>
                        ))}
                        <div className="ui-term__ln ui-term__gap" data-term-out aria-hidden="true" />
                        <div className="ui-term__ln ui-term__sum" data-term-out>
                          <span className="ui-term__key">Test files</span>
                          <span className="ui-term__val">6 passed</span>
                          <span className="ui-term__dim">(6)</span>
                        </div>
                        <div className="ui-term__ln ui-term__sum" data-term-out>
                          <span className="ui-term__key">Tests</span>
                          <span className="ui-term__val">28 passed</span>
                          <span className="ui-term__dim">(28)</span>
                        </div>
                        <div className="ui-term__ln ui-term__done" data-term-out data-term-done>
                          <span className="ui-term__ok">
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="m4.5 8.3 2.4 2.4 4.6-5" />
                            </svg>
                          </span>
                          <b>Done</b>
                          <span className="ui-term__dim">in 2.10s</span>
                        </div>
                        <div className="ui-term__ln ui-term__cmd" data-term-next>
                          <span className="ui-term__cwd">
                            ~/<span className="ui-term__up">advance/</span>contracts
                          </span>
                          <span className="ui-term__sig">$</span>
                          <span className="ui-term__typed" />
                          <i className="ui-term__caret" aria-hidden="true" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <LiveGlass />
    </main>

      <footer className="footer closing footer--dark ground-inverse g2m" id="contact" aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta close--word" data-reveal>
            <div className="section-head--split">
              <div>
                <h2 id="close-h">See what your sales qualify for</h2>
                <p className="t-lead">Connect the merchant wallet. Each offer is signed for 15 minutes.</p>
              </div>
              <a className="btn btn--primary" href="/merchant#offer">
                Check my offer
                <Arrow />
              </a>
            </div>
            <p className="close__word" aria-hidden="true">
              Advance
            </p>
          </div>
          <div className="closing__links">
            <div className="grid">
              <div className="span-4">
                <p className="footer__brand">
                  <Logo inverse size={36} />
                </p>
                <p className="footer__lede">Revenue-based financing for tUSD8 merchants.</p>
              </div>
              <div className="span-2 footer__col">
                <h3>Product</h3>
                <ul>
                  <li>
                    <a href="#how">How it works</a>
                  </li>
                  <li>
                    <a href="#ledger">Advance ledger</a>
                  </li>
                  <li>
                    <a href="#cap">Vault limits</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Merchants</h3>
                <ul>
                  <li>
                    <a href="/merchant">Merchant account</a>
                  </li>
                  {demoMerchant && (
                    <li>
                      <a href={"/store/" + demoMerchant}>Demo store</a>
                    </li>
                  )}
                  <li>
                    <a href="/merchant#redteam">Red-team test</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Lenders</h3>
                <ul>
                  <li>
                    <a href="/lender">Lender vault</a>
                  </li>
                  <li>
                    <a href="/lender#policy">Lending policy</a>
                  </li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Docs</h3>
                <ul>
                  <li>
                    <a href="/docs#checkout">Checkout</a>
                  </li>
                  <li>
                    <a href="/docs#underwriting">Underwriting</a>
                  </li>
                  {process.env.NEXT_PUBLIC_REPO_URL && (
                    <li>
                      <a href={repoUrl}>Source code</a>
                    </li>
                  )}
                </ul>
              </div>
            </div>
            <div className="footer__legal">
              <span>© 2026 Advance</span>
              <span>Testnet only. tUSD8 is a test token with no cash value.</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
