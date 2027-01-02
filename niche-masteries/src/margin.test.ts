import { describe, expect, it } from "vitest";
import { marginCheck } from "./margin";

describe("margin validator", () => {
  it("subtracts every cost, including percentage fees and returns", () => {
    const r = marginCheck({ price: 24, cost: 6, shipping: 4.5, fees: 8, returns: 3, ads: 5.6 });
    expect(r.costs).toBe(18.74);
    expect(r.profit).toBe(5.26);
    expect(r.margin).toBe(21.9);
    expect(r.verdict).toBe("go");
    expect(r.profitText).toBe("$5.26");
  });
  it("flags thin and losing products", () => {
    expect(marginCheck({ price: 20, cost: 10, shipping: 3, fees: 10, returns: 0, ads: 3 }).verdict).toBe("thin");
    const loss = marginCheck({ price: 10, cost: 9, shipping: 3, fees: 0, returns: 0, ads: 0 });
    expect(loss.verdict).toBe("loss");
    expect(loss.profitText).toBe("−$2.00");
  });
  it("treats bad input as zero", () => {
    expect(marginCheck({ price: Number.NaN, cost: -5, shipping: 0, fees: 0, returns: 0, ads: 0 }).margin).toBe(0);
  });
});
