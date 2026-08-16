export type CounterfactualState = "not_evaluable" | "cancelled" | "wait" | "review";

export type CounterfactualInput = {
  price: number;
  volume: number;
  entryPrice: number;
  invalidationPrice: number;
  averageVolume: number;
  riskCapPct: number;
  horizonWeeks: 2 | 4;
  earningsDaysAway: number | null;
  hasMarketEvidence: boolean;
  hasFundamentalEvidence: boolean;
  hasAuthorizedView: boolean;
};

export type CounterfactualOutcome = {
  state: CounterfactualState;
  label: string;
  rationale: string;
  priceDistancePct: number;
  volumeRatio: number;
  eventInsideWindow: boolean;
  initialPaperPositionPct: number;
  nextPaperPositionPct: number;
  activeEvidenceCount: number;
};

/**
 * A deterministic scenario evaluator. It deliberately operates only on values
 * that the research package supplied, so a what-if interaction can never be
 * mistaken for a new market-data or model call.
 */
export function evaluateCounterfactual(input: CounterfactualInput): CounterfactualOutcome {
  const priceDistancePct = ((input.price / input.entryPrice) - 1) * 100;
  const volumeRatio = input.volume / input.averageVolume;
  const eventInsideWindow = input.earningsDaysAway !== null
    && input.earningsDaysAway >= 0
    && input.earningsDaysAway <= input.horizonWeeks * 7;
  const activeEvidenceCount = [input.hasMarketEvidence, input.hasFundamentalEvidence, input.hasAuthorizedView]
    .filter(Boolean).length;
  const noPosition = {
    initialPaperPositionPct: 0,
    nextPaperPositionPct: 0,
  };

  if (!input.hasMarketEvidence) {
    return {
      state: "not_evaluable",
      label: "无法判定",
      rationale: "市场快照已被移除，价格、成交量和事件窗口均不可核验，因此不生成任何模拟仓位判断。",
      priceDistancePct,
      volumeRatio,
      eventInsideWindow,
      activeEvidenceCount,
      ...noPosition,
    };
  }

  if (input.price < input.invalidationPrice) {
    return {
      state: "cancelled",
      label: "撤销观察",
      rationale: "假设收盘价已落到撤销线下方。条件化计划失效，不加仓，也不进入人工复核。",
      priceDistancePct,
      volumeRatio,
      eventInsideWindow,
      activeEvidenceCount,
      ...noPosition,
    };
  }

  const priceConfirmed = input.price > input.entryPrice;
  const volumeConfirmed = input.volume >= input.averageVolume;
  if (priceConfirmed && volumeConfirmed && input.hasFundamentalEvidence) {
    return {
      state: "review",
      label: "进入人工复核",
      rationale: eventInsideWindow
        ? "价格和成交量假设均满足触发条件，但业绩事件落在所选窗口内。可以进入人工复核，业绩日前两个交易日不得提高模拟仓位。"
        : "价格和成交量假设均满足触发条件，且官方披露仍在证据集中。可以进入人工复核，不代表自动建仓。",
      priceDistancePct,
      volumeRatio,
      eventInsideWindow,
      activeEvidenceCount,
      initialPaperPositionPct: Math.min(2, input.riskCapPct),
      nextPaperPositionPct: Math.min(5, input.riskCapPct),
    };
  }

  const missingCondition = !priceConfirmed && !volumeConfirmed
    ? "价格和成交量"
    : !priceConfirmed
      ? "价格"
      : !volumeConfirmed
        ? "成交量"
        : "官方披露";
  return {
    state: "wait",
    label: "等待确认",
    rationale: `${missingCondition}尚未满足条件化计划。维持零模拟仓位，等待下一次可验证快照，而不是把假设当作交易信号。`,
    priceDistancePct,
    volumeRatio,
    eventInsideWindow,
    activeEvidenceCount,
    ...noPosition,
  };
}
