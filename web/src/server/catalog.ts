import "server-only";
export const catalog = {
  espresso: { name: "Espresso", price: 1000000n },
  filter: { name: "Filter coffee", price: 1500000n },
  beans: { name: "Sample bag", price: 2000000n },
} as const;
