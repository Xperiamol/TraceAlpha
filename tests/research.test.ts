import { describe, expect, it } from "vitest";
import { validatePublicDemoQuery, DEFAULT_INSTRUCTION } from "@/lib/research";

describe("validatePublicDemoQuery", () => {
  it("accepts the default CRM instruction", () => {
    expect(validatePublicDemoQuery(DEFAULT_INSTRUCTION)).toBe("");
  });

  it("accepts whitelisted financial acronyms alongside CRM", () => {
    expect(validatePublicDemoQuery("结合 10-Q 与 RPO、RSI 分析 CRM 的 BEAR 情景")).toBe("");
  });

  it("accepts the Paper-only execution boundary used by the official sample", () => {
    expect(
      validatePublicDemoQuery("分析 CRM 未来 2-4 周的 Paper-only 风险收益，只使用资料包中的来源 ID 和数值。"),
    ).toBe("");
  });

  it("accepts lowercase ticker mentions", () => {
    expect(validatePublicDemoQuery("看看 crm 未来两周的表现")).toBe("");
  });

  it("rejects unsupported tickers with the symbol in the message", () => {
    const msg = validatePublicDemoQuery("分析 AAPL 的风险收益");
    expect(msg).toContain("AAPL");
    expect(msg).not.toBe("");
  });

  it("rejects queries that never mention CRM", () => {
    expect(validatePublicDemoQuery("分析软件行业 ARR 趋势")).toContain("CRM");
  });

  it("rejects empty queries", () => {
    expect(validatePublicDemoQuery("")).toContain("CRM");
  });
});
