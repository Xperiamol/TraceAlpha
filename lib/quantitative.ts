export type QuantMetric = {
  id: string;
  label: string;
  value: number;
  display: string;
  change?: string;
  period: string;
  note: string;
  sourceIds: string[];
  kind: "reported" | "derived";
};

export type QuantitativeSnapshot = {
  asOf: string;
  label: string;
  notice: string;
  sourceCount: number;
  metrics: QuantMetric[];
};

type LooseRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is LooseRecord => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isMetric = (value: unknown): value is QuantMetric => {
  if (!isRecord(value)) return false;
  return ["id", "label", "display", "period", "note", "kind"].every((key) => typeof value[key] === "string")
    && typeof value.value === "number"
    && Array.isArray(value.sourceIds);
};

/**
 * Reads numbers that were explicitly supplied in a research package. It never
 * manufactures a quote, a technical indicator, or an estimated valuation.
 */
export function readQuantitativeSnapshot(manifest: unknown): QuantitativeSnapshot | null {
  if (!isRecord(manifest)) return null;
  const snapshot = isRecord(manifest.quantitative_snapshot) ? manifest.quantitative_snapshot : manifest;
  if (
    typeof snapshot.as_of !== "string" ||
    typeof snapshot.label !== "string" ||
    typeof snapshot.notice !== "string" ||
    !Array.isArray(snapshot.metrics)
  ) return null;

  const metrics = snapshot.metrics.filter(isMetric);
  if (metrics.length === 0) return null;

  return {
    asOf: snapshot.as_of,
    label: snapshot.label,
    notice: snapshot.notice,
    sourceCount: typeof snapshot.source_count === "number" ? snapshot.source_count : 0,
    metrics,
  };
}

export function findMetric(snapshot: QuantitativeSnapshot | null, id: string) {
  return snapshot?.metrics.find((metric) => metric.id === id);
}

export function formatSnapshotDate(value: string) {
  return value.slice(0, 10);
}

/**
 * Recomputes simple ratios from the supplied values in the browser. Derived
 * cards are deliberately limited to transparent arithmetic, never forecasts.
 */
export function withDerivedMetrics(snapshot: QuantitativeSnapshot | null): QuantitativeSnapshot | null {
  if (!snapshot) return null;
  const reported = snapshot.metrics.filter((metric) => metric.kind === "reported");
  const byId = new Map(reported.map((metric) => [metric.id, metric]));
  const revenue = byId.get("q1-revenue");
  const fcf = byId.get("free-cash-flow");
  const rpo = byId.get("rpo");
  const close = byId.get("market-close");
  const high = byId.get("fifty-two-week-high");
  const derived: QuantMetric[] = [];

  if (revenue && fcf) {
    const value = (fcf.value / revenue.value) * 100;
    derived.push({
      id: "fcf-margin-derived",
      label: "自由现金流率",
      value,
      display: `${value.toFixed(1)}%`,
      period: fcf.period,
      note: "自由现金流 / 季度收入，由浏览器计算",
      sourceIds: Array.from(new Set([...fcf.sourceIds, ...revenue.sourceIds])),
      kind: "derived",
    });
  }

  if (revenue && rpo) {
    const value = rpo.value / revenue.value;
    derived.push({
      id: "rpo-revenue-derived",
      label: "RPO 覆盖倍数",
      value,
      display: `${value.toFixed(2)}x`,
      period: rpo.period,
      note: "RPO / FY27 Q1 收入，由浏览器计算，不等同于收入预测",
      sourceIds: Array.from(new Set([...rpo.sourceIds, ...revenue.sourceIds])),
      kind: "derived",
    });
  }

  if (close && high) {
    const value = ((close.value / high.value) - 1) * 100;
    derived.push({
      id: "from-52w-high-derived",
      label: "距 52 周高点",
      value,
      display: `${value.toFixed(1)}%`,
      period: close.period,
      note: "(历史收盘价 / 52 周高点 - 1)，由浏览器计算",
      sourceIds: Array.from(new Set([...close.sourceIds, ...high.sourceIds])),
      kind: "derived",
    });
  }

  return { ...snapshot, metrics: [...reported, ...derived] };
}
