import { hashTypedData } from "viem";
import { expect, it } from "vitest";
import { offerData, quoteData } from "./index";
it("matches the Solidity quote and offer digests", () => {
  const merchant = "0x0000000000000000000000000000000000003000",
    expiresAt = 2000000000n;
  expect(
    hashTypedData(
      quoteData(44005, "0x0000000000000000000000000000000000001000", {
        merchant,
        orderId: `0x${"ab".repeat(32)}`,
        amount: 1000000n,
        expiresAt,
      }),
    ),
  ).toBe("0x33bd5cc8f282ff3d578f653dc52bf0d5699b42d406074564f91e116dd02a9f84");
  expect(
    hashTypedData(
      offerData(44005, "0x0000000000000000000000000000000000002000", {
        merchant,
        principal: 5000000n,
        fee: 300000n,
        splitBps: 1000,
        termSeconds: 86400,
        expiresAt,
        nonce: 42n,
      }),
    ),
  ).toBe("0xbd13b136b2a8393a1a80d57ead14e20bcbb10cb3c9c283bea8a40f9f71f31c83");
});
