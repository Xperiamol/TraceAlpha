"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMemo, useState } from "react";
import { evaluateCounterfactual, type CounterfactualOutcome, type CounterfactualState } from "@/lib/counterfactual";

type ScenarioSource = {
  key: "market" | "fundamental" | "authorized";
  label: string;
  sourceId: string;
};

type CounterfactualLabProps = {
  baselinePrice: number;
  averageVolume: number;
  entryPrice: number;
  invalidationPrice: number;
  asOf: string;
  earningsDate?: string;
  sources: ScenarioSource[];
};

const stateStyle: Record<CounterfactualState, { badge: string; rail: string }> = {
  not_evaluable: { badge: "border-rose-300/30 bg-rose-400/10 text-rose-100", rail: "border-rose-300/25 bg-rose-400/[.045]" },
  cancelled: { badge: "border-rose-300/30 bg-rose-400/10 text-rose-100", rail: "border-rose-300/25 bg-rose-400/[.045]" },
  wait: { badge: "border-amber-200/30 bg-amber-100/10 text-amber-100", rail: "border-amber-200/25 bg-amber-50/[.045]" },
  review: { badge: "border-emerald-300/30 bg-emerald-400/10 text-emerald-100", rail: "border-emerald-300/25 bg-emerald-400/[.045]" },
};

const fmtVolume = (value: number) => `${value.toFixed(2)}M`;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function daysBetween(from: string, to?: string) {
  if (!to) return null;
  const start = Date.parse(from);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.round((end - start) / 86_400_000);
}

function PriceThresholdChart({
  min,
  max,
  price,
  invalidationPrice,
  entryPrice,
}: {
  min: number;
  max: number;
  price: number;
  invalidationPrice: number;
  entryPrice: number;
}) {
  const x = (value: number) => 34 + ((clamp(value, min, max) - min) / (max - min)) * 652;
  const invalidationX = x(invalidationPrice);
  const entryX = x(entryPrice);
  const priceX = x(price);

  return (
    <figure aria-label="价格条件图">
      <svg viewBox="0 0 720 108" className="mt-2 w-full" role="img" aria-label={`撤销线 ${invalidationPrice.toFixed(2)} 美元，入场触发 ${entryPrice.toFixed(2)} 美元，当前假设 ${price.toFixed(2)} 美元`}>
        <rect x="34" y="42" width={Math.max(0, invalidationX - 34)} height="10" rx="5" className="fill-rose-400/35" />
        <rect x={invalidationX} y="42" width={Math.max(0, entryX - invalidationX)} height="10" className="fill-amber-200/35" />
        <rect x={entryX} y="42" width={Math.max(0, 686 - entryX)} height="10" rx="5" className="fill-emerald-400/35" />
        <line x1="34" y1="47" x2="686" y2="47" className="stroke-slate-600" strokeWidth="1" />
        <line x1={invalidationX} y1="30" x2={invalidationX} y2="68" className="stroke-rose-200" strokeWidth="1.5" />
        <line x1={entryX} y1="30" x2={entryX} y2="68" className="stroke-emerald-200" strokeWidth="1.5" />
        <line x1={priceX} y1="18" x2={priceX} y2="73" className="stroke-cyan-200" strokeWidth="2" />
        <circle cx={priceX} cy="47" r="5" className="fill-cyan-200 stroke-slate-950" strokeWidth="3" />
        <text x={invalidationX} y="88" textAnchor="middle" className="fill-rose-100 font-mono text-[10px]">撤销 ${invalidationPrice.toFixed(2)}</text>
        <text x={entryX} y="20" textAnchor="middle" className="fill-emerald-100 font-mono text-[10px]">触发 ${entryPrice.toFixed(2)}</text>
        <text x={priceX} y="102" textAnchor="middle" className="fill-cyan-100 font-mono text-[10px]">假设 ${price.toFixed(2)}</text>
      </svg>
    </figure>
  );
}

function SensitivityMatrix({
  cells,
  activeRow,
  activeColumn,
}: {
  cells: CounterfactualOutcome[][];
  activeRow: number;
  activeColumn: number;
}) {
  const rowLabels = ["下破", "区间", "突破"];
  const columnLabels = ["量 < 1x", "量 ≥ 1x"];
  const tone: Record<CounterfactualState, string> = {
    not_evaluable: "border-rose-300/25 bg-rose-400/[.045] text-rose-100",
    cancelled: "border-rose-300/25 bg-rose-400/[.045] text-rose-100",
    wait: "border-amber-200/25 bg-amber-50/[.045] text-amber-100",
    review: "border-emerald-300/25 bg-emerald-400/[.045] text-emerald-100",
  };

  return (
    <div className="grid grid-cols-[52px_repeat(2,minmax(0,1fr))] gap-1.5" role="table" aria-label="价格和成交量敏感性矩阵">
      <div />
      {columnLabels.map((label) => <div key={label} role="columnheader" className="pb-1 text-center font-mono text-[10px] text-slate-500">{label}</div>)}
      {cells.map((row, rowIndex) => (
        <div key={rowLabels[rowIndex]} className="contents">
          <div role="rowheader" className="flex items-center font-mono text-[10px] text-slate-500">{rowLabels[rowIndex]}</div>
          {row.map((cell, columnIndex) => (
            <div
              key={`${rowIndex}-${columnIndex}`}
              role="cell"
              className={`rounded-lg border px-2 py-2 text-center text-[11px] font-medium ${tone[cell.state]} ${activeRow === rowIndex && activeColumn === columnIndex ? "ring-1 ring-cyan-200/80" : ""}`}
            >
              {cell.label}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function EventWindowChart({ asOf, earningsDate, horizonWeeks }: { asOf: string; earningsDate?: string; horizonWeeks: 2 | 4 }) {
  const eventDays = daysBetween(asOf, earningsDate);
  const eventX = eventDays === null ? null : 34 + clamp(eventDays / 28, 0, 1) * 652;
  const horizonX = 34 + (horizonWeeks / 4) * 652;

  return (
    <figure aria-label="研究周期与业绩事件窗口">
      <svg viewBox="0 0 720 88" className="mt-2 w-full" role="img" aria-label={eventDays === null ? "未提供业绩事件日期" : `业绩事件距资料时点 ${eventDays} 天`}>
        <rect x="34" y="32" width={Math.max(0, horizonX - 34)} height="12" rx="6" className="fill-cyan-300/25" />
        <line x1="34" y1="38" x2="686" y2="38" className="stroke-slate-600" strokeWidth="1" />
        <line x1="360" y1="26" x2="360" y2="52" className="stroke-slate-500" strokeWidth="1" />
        <line x1="686" y1="26" x2="686" y2="52" className="stroke-slate-500" strokeWidth="1" />
        {eventX !== null && <><line x1={eventX} y1="16" x2={eventX} y2="58" className="stroke-amber-200" strokeWidth="1.5" /><circle cx={eventX} cy="38" r="4" className="fill-amber-200" /></>}
        <text x="34" y="72" textAnchor="start" className="fill-slate-500 font-mono text-[10px]">资料时点</text>
        <text x="360" y="72" textAnchor="middle" className="fill-slate-500 font-mono text-[10px]">2 周</text>
        <text x="686" y="72" textAnchor="end" className="fill-slate-500 font-mono text-[10px]">4 周</text>
        {eventX !== null && <text x={eventX} y="12" textAnchor="middle" className="fill-amber-100 font-mono text-[10px]">业绩 {earningsDate?.slice(5)}</text>}
      </svg>
    </figure>
  );
}

export default function CounterfactualLab({
  baselinePrice,
  averageVolume,
  entryPrice,
  invalidationPrice,
  asOf,
  earningsDate,
  sources,
}: CounterfactualLabProps) {
  const reduceMotion = useReducedMotion();
  const [price, setPrice] = useState(baselinePrice);
  const [volumeMultiplier, setVolumeMultiplier] = useState(1);
  const [horizonWeeks, setHorizonWeeks] = useState<2 | 4>(4);
  const [riskCapPct, setRiskCapPct] = useState(8);
  const [enabledSources, setEnabledSources] = useState<Record<ScenarioSource["key"], boolean>>({
    market: true,
    fundamental: true,
    authorized: true,
  });

  const earningsDaysAway = useMemo(() => daysBetween(asOf, earningsDate), [asOf, earningsDate]);
  const volume = averageVolume * volumeMultiplier;
  const hasSource = (key: ScenarioSource["key"]) => sources.some((source) => source.key === key && source.sourceId !== "未提供");
  const evidence = {
    hasMarketEvidence: hasSource("market") && enabledSources.market,
    hasFundamentalEvidence: hasSource("fundamental") && enabledSources.fundamental,
    hasAuthorizedView: hasSource("authorized") && enabledSources.authorized,
  };
  const evaluateScenario = (scenarioPrice: number, scenarioVolume: number) => evaluateCounterfactual({
    price: scenarioPrice,
    volume: scenarioVolume,
    entryPrice,
    invalidationPrice,
    averageVolume,
    riskCapPct,
    horizonWeeks,
    earningsDaysAway,
    ...evidence,
  });
  const outcome = evaluateScenario(price, volume);
  const sensitivityCells = [
    invalidationPrice - 0.01,
    (invalidationPrice + entryPrice) / 2,
    entryPrice + 0.01,
  ].map((scenarioPrice) => [
    evaluateScenario(scenarioPrice, averageVolume * 0.8),
    evaluateScenario(scenarioPrice, averageVolume * 1.2),
  ]);
  const activePriceBand = price < invalidationPrice ? 0 : price > entryPrice ? 2 : 1;
  const activeVolumeBand = volume >= averageVolume ? 1 : 0;
  const style = stateStyle[outcome.state];
  const priceMin = Math.floor(invalidationPrice * 0.9);
  const priceMax = Math.ceil(entryPrice * 1.1);

  const reset = () => {
    setPrice(baselinePrice);
    setVolumeMultiplier(1);
    setHorizonWeeks(4);
    setRiskCapPct(8);
    setEnabledSources({ market: true, fundamental: true, authorized: true });
  };

  return (
    <section className="glass mt-5 overflow-hidden" aria-labelledby="counterfactual-heading">
      <div className="border-b border-white/10 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="counterfactual-heading" className="text-lg font-semibold text-slate-50">反事实实验</h2>
            <p className="mt-1 text-sm text-slate-400">调整条件，观察决策边界。</p>
          </div>
          <button type="button" onClick={reset} className="btn-ghost shrink-0 !px-3.5 !py-2 !text-xs">恢复基准</button>
        </div>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
        <div className="border-b border-white/10 p-5 sm:p-6 xl:border-b-0 xl:border-r">
          <div className="grid gap-5">
            <div>
              <div className="flex items-end justify-between gap-4">
                <label htmlFor="scenario-price" className="text-sm font-medium text-slate-200">假设收盘价</label>
                <output htmlFor="scenario-price" className="font-mono text-sm font-semibold text-cyan-100">${price.toFixed(2)}</output>
              </div>
              <input
                id="scenario-price"
                type="range"
                min={priceMin}
                max={priceMax}
                step="0.1"
                value={price}
                onChange={(event) => setPrice(Number(event.target.value))}
                className="mt-3 h-2 w-full cursor-pointer accent-cyan-300"
              />
              <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-500"><span>${priceMin.toFixed(0)}</span><span>触发 ${entryPrice.toFixed(2)}</span><span>${priceMax.toFixed(0)}</span></div>
            </div>

            <div>
              <div className="flex items-end justify-between gap-4">
                <label htmlFor="scenario-volume" className="text-sm font-medium text-slate-200">假设当日成交量</label>
                <output htmlFor="scenario-volume" className="font-mono text-sm font-semibold text-cyan-100">{fmtVolume(volume)}</output>
              </div>
              <input
                id="scenario-volume"
                type="range"
                min="0.5"
                max="1.6"
                step="0.1"
                value={volumeMultiplier}
                onChange={(event) => setVolumeMultiplier(Number(event.target.value))}
                className="mt-3 h-2 w-full cursor-pointer accent-cyan-300"
              />
              <p className="mt-2 text-[11px] leading-5 text-slate-500">20 日均量 {fmtVolume(averageVolume)}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm font-medium text-slate-200">研究周期</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {([2, 4] as const).map((weeks) => (
                    <button
                      key={weeks}
                      type="button"
                      aria-pressed={horizonWeeks === weeks}
                      onClick={() => setHorizonWeeks(weeks)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition active:translate-y-px ${horizonWeeks === weeks ? "border-cyan-300/50 bg-cyan-300/10 text-cyan-100" : "border-white/10 bg-slate-950/25 text-slate-400 hover:border-white/20 hover:text-slate-200"}`}
                    >
                      {weeks} 周
                    </button>
                  ))}
                </div>
              </fieldset>
              <div>
                <div className="flex items-end justify-between gap-3"><label htmlFor="scenario-risk" className="text-sm font-medium text-slate-200">单标的上限</label><output htmlFor="scenario-risk" className="font-mono text-sm font-semibold text-cyan-100">{riskCapPct}%</output></div>
                <input id="scenario-risk" type="range" min="1" max="8" step="1" value={riskCapPct} onChange={(event) => setRiskCapPct(Number(event.target.value))} className="mt-3 h-2 w-full cursor-pointer accent-cyan-300" />
                <p className="mt-2 text-[11px] leading-5 text-slate-500">上限 8%</p>
              </div>
            </div>

            <fieldset>
              <legend className="text-sm font-medium text-slate-200">证据</legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {sources.map((source) => {
                  const enabled = enabledSources[source.key];
                  return (
                    <button
                      key={source.key}
                      type="button"
                      aria-pressed={enabled}
                      onClick={() => setEnabledSources((current) => ({ ...current, [source.key]: !current[source.key] }))}
                      className={`rounded-xl border p-3 text-left transition active:translate-y-px ${enabled ? "border-white/15 bg-slate-950/30 hover:border-cyan-300/35" : "border-rose-300/25 bg-rose-400/[.045]"}`}
                    >
                      <p className={`text-xs font-medium ${enabled ? "text-slate-200" : "text-rose-100"}`}>{enabled ? "纳入" : "已排除"} {source.label}</p>
                      <p className="mt-1 font-mono text-[10px] leading-4 text-slate-500">{source.sourceId}</p>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-sm font-medium text-slate-200">结果</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${outcome.state}-${price}-${volumeMultiplier}-${horizonWeeks}-${riskCapPct}-${Object.values(enabledSources).join("")}`}
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className={`mt-4 rounded-2xl border p-4 sm:p-5 ${style.rail}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className={`rounded-full border px-2.5 py-1 font-mono text-[10px] ${style.badge}`}>{outcome.label}</span>
                <span className="font-mono text-[11px] text-slate-400">证据 {outcome.activeEvidenceCount} / {sources.length}</span>
              </div>
              <p className="mt-4 text-base leading-7 text-slate-100">{outcome.rationale}</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-slate-950/30 p-3.5"><p className="text-[11px] text-slate-500">距入场触发</p><p className="mt-1 font-mono text-lg font-semibold text-slate-100">{outcome.priceDistancePct >= 0 ? "+" : ""}{outcome.priceDistancePct.toFixed(1)}%</p></div>
                <div className="rounded-xl border border-white/10 bg-slate-950/30 p-3.5"><p className="text-[11px] text-slate-500">成交量确认</p><p className="mt-1 font-mono text-lg font-semibold text-slate-100">{outcome.volumeRatio.toFixed(2)}x</p></div>
                <div className="rounded-xl border border-white/10 bg-slate-950/30 p-3.5"><p className="text-[11px] text-slate-500">事件窗口</p><p className="mt-1 text-sm font-semibold text-slate-100">{outcome.eventInsideWindow ? "业绩日在窗口内" : "窗口外或未提供"}</p></div>
                <div className="rounded-xl border border-white/10 bg-slate-950/30 p-3.5"><p className="text-[11px] text-slate-500">允许的模拟仓位</p><p className="mt-1 font-mono text-lg font-semibold text-slate-100">{outcome.initialPaperPositionPct}%{outcome.nextPaperPositionPct ? ` → ${outcome.nextPaperPositionPct}%` : ""}</p></div>
              </div>
            </motion.div>
          </AnimatePresence>

        </div>
      </div>

      <div className="border-t border-white/10 px-5 py-5 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)]">
          <section className="rounded-2xl border border-white/10 bg-slate-950/25 p-4">
            <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-medium text-slate-200">价格条件图</h3><span className="font-mono text-[10px] text-slate-500">USD</span></div>
            <PriceThresholdChart min={priceMin} max={priceMax} price={price} invalidationPrice={invalidationPrice} entryPrice={entryPrice} />
          </section>
          <section className="rounded-2xl border border-white/10 bg-slate-950/25 p-4">
            <h3 className="text-sm font-medium text-slate-200">事件窗口</h3>
            <EventWindowChart asOf={asOf} earningsDate={earningsDate} horizonWeeks={horizonWeeks} />
          </section>
        </div>
        <section className="mt-4 rounded-2xl border border-white/10 bg-slate-950/25 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-medium text-slate-200">情景敏感性</h3><span className="text-[11px] text-slate-500">价格 × 成交量</span></div>
          <div className="mt-4"><SensitivityMatrix cells={sensitivityCells} activeRow={activePriceBand} activeColumn={activeVolumeBand} /></div>
        </section>
      </div>
    </section>
  );
}
