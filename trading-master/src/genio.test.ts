import { describe, expect, it } from "vitest";
import { CFTC_LABEL, CFTC_NOTICE, GENIO, PRODUCT_NAME } from "./genioConfig";

describe("Genio config", () => {
  it("points every call to action at the Master Control Center", () => {
    expect(GENIO.controlCenterBase).toBe("https://master-control-center.apps.grok.bot");
    expect(GENIO.funnelUrl).toBe("https://master-control-center.apps.grok.bot/funnel");
    expect(GENIO.dashboardUrl).toBe("https://master-control-center.apps.grok.bot/dashboard");
  });

  it("keeps Gen.io as text until the domain is ours", () => {
    expect(GENIO.brandUrl).toBe("https://Gen.io");
    expect(GENIO.brandUrlLive).toBe(false);
  });

  it("uses the official name", () => {
    expect(PRODUCT_NAME).toBe("Trading Mastery v.1.0 (Genio)");
  });

  it("carries the statement prescribed by 17 CFR 4.41(b)(1)(i) verbatim, with two translations", () => {
    expect(CFTC_LABEL).toBe("CFTC RULE 4.41");
    expect(CFTC_NOTICE.en).toBe(
      "These results are based on simulated or hypothetical performance results that have certain inherent limitations. Unlike the results shown in an actual performance record, these results do not represent actual trading. Also, because these trades have not actually been executed, these results may have under-or over-compensated for the impact, if any, of certain market factors, such as lack of liquidity. Simulated or hypothetical trading programs in general are also subject to the fact that they are designed with the benefit of hindsight. No representation is being made that any account will or is likely to achieve profits or losses similar to these being shown.",
    );
    for (const text of Object.values(CFTC_NOTICE)) expect(text.split(/\.(?:\s|$)/).filter(Boolean)).toHaveLength(5);
    expect(new Set(Object.values(CFTC_NOTICE)).size).toBe(3);
  });
});
