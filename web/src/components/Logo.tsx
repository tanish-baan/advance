/** The Advance mark: a receipt printing out of the checkout, split into the merchant's and the lender's strips. */
export function Logo({ inverse = false, size = 26 }: { inverse?: boolean; size?: number }) {
  return (
    // a static brand file from /public: no layout shift, no optimisation needed
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="logo-mark"
      src={inverse ? "/brand/advance-icon-dark.svg" : "/brand/advance-icon.svg"}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
    />
  );
}
