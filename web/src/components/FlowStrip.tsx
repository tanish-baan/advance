/**
 * A looping picture of one real sale: the buyer's coin enters the checkout, then leaves split between the merchant
 * and the lender (or whole to the merchant when no advance is open). SVG with SMIL timing, so it runs without
 * script; the coins hide under reduced motion (home.css).
 */
type Props = { id: string; toMerchant: string; toLender: string; split: boolean; delay: number };

const DUR = "4.2s";
const loop = { dur: DUR, repeatCount: "indefinite" } as const;

export function FlowStrip({ id, toMerchant, toLender, split, delay }: Props) {
  const begin = `${delay}s`;
  const pIn = `fs-in-${id}`,
    pM = `fs-m-${id}`,
    pL = `fs-l-${id}`;
  return (
    <svg className="flow-strip" viewBox="0 0 320 112" role="img" aria-label={`Buyer pays the checkout; ${toMerchant} goes to the merchant and ${toLender} to the lender`}>
      <path id={pIn} className="fs-path" d="M40 56 H118" />
      <path id={pM} className="fs-path" d="M182 56 C226 56 236 30 278 30" />
      <path id={pL} className={"fs-path" + (split ? " is-lender" : " is-idle")} d="M182 56 C226 56 236 82 278 82" />

      {/* buyer */}
      <circle className="fs-node" cx="26" cy="56" r="14" />
      <path className="fs-glyph" d="M21 61.5v-1a5 5 0 0 1 10 0v1M26 54.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />
      <text className="fs-label" x="26" y="88" textAnchor="middle">Buyer</text>

      {/* checkout: lights up as the coin arrives */}
      <rect className="fs-checkout" x="118" y="42" width="64" height="28" rx="8" />
      <rect className="fs-checkout-glow" x="118" y="42" width="64" height="28" rx="8" opacity="0">
        <animate attributeName="opacity" values="0;0;.55;0;0" keyTimes="0;.28;.34;.46;1" begin={begin} {...loop} />
      </rect>
      <text className="fs-checkout-text" x="150" y="59.5" textAnchor="middle">Checkout</text>

      {/* merchant */}
      <circle className="fs-node is-merchant" cx="290" cy="30" r="10">
        <animate attributeName="r" values="10;10;13;10;10" keyTimes="0;.7;.76;.86;1" begin={begin} {...loop} />
      </circle>
      <text className="fs-label" x="290" y="12" textAnchor="middle">Merchant</text>
      <text className="fs-pop" x="246" y="18" textAnchor="middle" opacity="0">
        +{toMerchant}
        <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.7;.76;.92;1" begin={begin} {...loop} />
      </text>

      {/* lender */}
      <circle className={"fs-node" + (split ? " is-lender" : " is-idle")} cx="290" cy="82" r="10">
        {split && <animate attributeName="r" values="10;10;13;10;10" keyTimes="0;.7;.76;.86;1" begin={begin} {...loop} />}
      </circle>
      <text className="fs-label" x="290" y="108" textAnchor="middle">Lender</text>
      <text className={"fs-pop" + (split ? " is-lender" : " is-idle")} x="246" y="104" textAnchor="middle" opacity={split ? 0 : 1}>
        +{toLender}
        {split && <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.7;.76;.92;1" begin={begin} {...loop} />}
      </text>

      {/* the buyer's coin */}
      <circle className="fs-coin" r="7" opacity="0">
        <animateMotion keyPoints="0;0;1;1" keyTimes="0;.04;.3;1" calcMode="linear" begin={begin} {...loop}>
          <mpath href={`#${pIn}`} />
        </animateMotion>
        <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.04;.29;.31;1" begin={begin} {...loop} />
      </circle>
      {/* the merchant's share */}
      <circle className="fs-coin is-merchant" r={split ? 6 : 7} opacity="0">
        <animateMotion keyPoints="0;0;1;1" keyTimes="0;.36;.7;1" calcMode="linear" begin={begin} {...loop}>
          <mpath href={`#${pM}`} />
        </animateMotion>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.35;.37;.69;.71;1" begin={begin} {...loop} />
      </circle>
      {/* the lender's share, only while an advance is open */}
      {split && (
        <circle className="fs-coin is-lender" r="4" opacity="0">
          <animateMotion keyPoints="0;0;1;1" keyTimes="0;.36;.7;1" calcMode="linear" begin={begin} {...loop}>
            <mpath href={`#${pL}`} />
          </animateMotion>
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.35;.37;.69;.71;1" begin={begin} {...loop} />
        </circle>
      )}
    </svg>
  );
}
