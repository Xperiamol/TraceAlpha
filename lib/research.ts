/**
 * Pure research-domain helpers for the public CRM demo.
 *
 * The public prototype only ships a single synthetic instrument (CRM), so the
 * query guard below whitelists the ticker plus the financial acronyms that may
 * legitimately appear in a research instruction. Anything else is rejected with
 * an actionable message instead of silently falling back.
 */

/** Ticker and acronyms allowed in the public demo instruction text. */
export const SUPPORTED_TERMS: ReadonlySet<string> = new Set([
  "CRM", "AI", "ARR", "ATR", "BASE", "BEAR", "BULL", "CFO", "CIO", "CRPO",
  "DMA", "FY", "GAAP", "ID", "ONLY", "PAPER", "RPO", "RSI", "SEC", "SPY", "USD",
]);

/**
 * Validate a natural-language research instruction for the public demo scope.
 * Returns an empty string when the query is acceptable, otherwise a
 * user-facing (Chinese) error message.
 */
export function validatePublicDemoQuery(query: string): string {
  const symbols = query.toUpperCase().match(/\b[A-Z]{2,6}\b/g) ?? [];
  const unsupported = symbols.find((s) => !SUPPORTED_TERMS.has(s));
  if (unsupported) {
    return `当前公开原型仅开放 CRM 合成样例，暂不支持 ${unsupported}。`;
  }
  if (!(symbols as string[]).includes("CRM")) {
    return "请在研究问题中保留标的 CRM。";
  }
  return "";
}

/** Default instruction pre-filled in the studio form (from the test set). */
export const DEFAULT_INSTRUCTION =
  "分析 CRM 未来 2-4 周的风险收益：结合最新 10-Q、管理层指引、价格形态、近 7 日新闻和两个已授权观点来源；单标的模拟仓位上限 8%，给出支持与反对证据，并说明什么情况下不应采取行动。";
