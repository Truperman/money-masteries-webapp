import { describe, expect, it } from "vitest";
import { programBill, programBillParts, shareAmount, usageTotals, voiceCost } from "./billing";
import { seedStudents } from "./data";
import { programBillCopy } from "./format";

describe("program bill", () => {
  it("bills 30% when that is above the $17 floor", () => {
    expect(shareAmount(4200)).toBe(1260);
    expect(programBill(4200, 1_000_000)).toBe(1260);
    expect(programBill(210, 1_000_000)).toBe(63);
    expect(programBill(80, 1_000_000)).toBe(24);
  });

  it("bills the $17 floor on a loss, a flat month, or a share under $17", () => {
    expect(shareAmount(-40)).toBe(0);
    expect(programBill(-40, 1_000_000)).toBe(17);
    expect(programBill(0, 1_000_000)).toBe(17);
    expect(programBill(50, 1_000_000)).toBe(17);
  });

  it("explains a profit month, a loss, and a reached share cap", () => {
    expect(programBillCopy(4200, 1_000_000, true)).toContain("$1,260");
    expect(programBillCopy(4200, 1_000_000, true)).toContain("30%");
    expect(programBillCopy(4200, 1_000_000, true)).toContain("$10,000,000");
    expect(programBillCopy(4200, 1_000_000, true)).toContain("goal");
    expect(programBillCopy(4200, 1_000_000, true)).toContain("not guaranteed");
    expect(programBillCopy(-40, 1_000_000, true)).toContain("$17");
    expect(programBillCopy(4200, 0, true)).toContain("share cap");
    expect(programBillCopy(4200, 0, true).toLowerCase()).not.toContain("paid down");
  });

  it("prices sample students on the same formula", () => {
    const maya = seedStudents().find((student) => student.id === "maya");
    const priya = seedStudents().find((student) => student.id === "priya");
    expect(maya && programBill(maya.monthlyProfit, 1_000_000)).toBe(1260);
    expect(maya?.payments.filter((payment) => payment.kind === "program").every((payment) => payment.amount === 1260)).toBe(true);
    expect(priya && programBill(priya.monthlyProfit, 1_000_000)).toBe(17);
    expect((maya?.usage.length ?? 0) > 0).toBe(true);
  });

  it("caps the payment at the remaining balance", () => {
    expect(programBill(4200, 10)).toBe(10);
    expect(programBill(4200, 0)).toBe(0);
    expect(programBillParts(4200, 10).cappedByBalance).toBe(true);
  });

});

describe("AI usage", () => {
  it("bills cost times the markup and keeps the margin", () => {
    const totals = usageTotals([1.44, 0.62, 0.11], 2);
    expect(totals.cost).toBe(2.17);
    expect(totals.billed).toBe(4.34);
    expect(totals.margin).toBe(2.17);
  });

  it("falls back to 2× when the markup is unset", () => {
    expect(usageTotals([1], 0).billed).toBe(2);
  });

  it("prices a spoken line at the sample voice rate", () => {
    expect(voiceCost(60)).toBe(0.08);
    expect(voiceCost(0)).toBe(0.01);
  });
});
