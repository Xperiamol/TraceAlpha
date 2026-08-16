import { describe, expect, it } from "vitest";
import { evaluateCounterfactual } from "@/lib/counterfactual";

const BASE = {
  price: 184.02,
  volume: 12.770049,
  entryPrice: 189.44,
  invalidationPrice: 181.5,
  averageVolume: 12.770049,
  riskCapPct: 8,
  horizonWeeks: 4 as const,
  earningsDaysAway: 17,
  hasMarketEvidence: true,
  hasFundamentalEvidence: true,
  hasAuthorizedView: true,
};

describe("evaluateCounterfactual", () => {
  it("keeps the baseline scenario in a waiting state", () => {
    const result = evaluateCounterfactual(BASE);
    expect(result.state).toBe("wait");
    expect(result.initialPaperPositionPct).toBe(0);
    expect(result.eventInsideWindow).toBe(true);
  });

  it("requires review after price and volume pass with official fundamentals present", () => {
    const result = evaluateCounterfactual({ ...BASE, price: 190, volume: 13 });
    expect(result.state).toBe("review");
    expect(result.initialPaperPositionPct).toBe(2);
    expect(result.nextPaperPositionPct).toBe(5);
  });

  it("blocks the scenario when market evidence is removed", () => {
    const result = evaluateCounterfactual({ ...BASE, hasMarketEvidence: false });
    expect(result.state).toBe("not_evaluable");
    expect(result.initialPaperPositionPct).toBe(0);
  });

  it("cancels observation below the invalidation price", () => {
    const result = evaluateCounterfactual({ ...BASE, price: 181.49 });
    expect(result.state).toBe("cancelled");
  });
});
