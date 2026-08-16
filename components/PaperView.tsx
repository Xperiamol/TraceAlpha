"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { Portfolio, OrderResult, DecisionPack } from "@/lib/types";
import { api, fmtDateTime } from "@/lib/api";

export default function PaperView({
  taskId,
  approvalId,
  pack,
}: {
  taskId: string;
  approvalId: string | null;
  pack: DecisionPack | null;
}) {
  const [pf, setPf] = useState<Portfolio | null>(null);
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<OrderResult | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api<Portfolio>("/v1/portfolio").then(setPf).catch((e) => setStatus(e.message));
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (approvalId && pack?.suggested_position_pct != null && pf && !qty) {
      const p = Number(price) || pack.last_price_hint || 275.4;
      setQty(String(Math.floor((pack.suggested_position_pct / 100) * pf.nav_usd / p)));
      if (!price) setPrice(p.toFixed(2));
    }
  }, [approvalId, pack, pf]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitOrder = async () => {
    if (!approvalId) return setStatus("先在决策包页获得人工批准（Reviewer 角色）。");
    setBusy(true);
    setStatus("正在执行确定性风险检查…");
    try {
      const r = await api<OrderResult>("/v1/paper-orders", {
        method: "POST",
        body: JSON.stringify({
          task_id: taskId,
          approval_id: approvalId,
          qty: parseFloat(qty),
          limit_price: parseFloat(price),
        }),
      });
      setResult(r);
      setStatus(r.guard.allowed ? "风险检查通过 · 模拟订单已受理" : "风险检查未通过");
      await load();
    } catch (e: any) {
      setStatus(`失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const limits = pf
    ? [
        ["单标的", pf.positions.find((p) => p.ticker === "CRM")?.weight_pct ?? 0, pf.risk_limits.single_name_max_pct],
        ["软件行业", pf.software_sector_pct, pf.risk_limits.industry_max_pct],
        ["总仓位", pf.total_exposure_pct, pf.risk_limits.total_exposure_max_pct],
      ] as const
    : [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Portfolio */}
      <div className="glass p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">模拟组合</h2>
          <span className="chip border-neon-cyan/25 bg-neon-cyan/10 text-neon-cyan">Paper-only</span>
        </div>
        {pf && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["NAV", `$${pf.nav_usd.toLocaleString()}`, "text-slate-900"],
                ["回撤", `${pf.current_drawdown_pct}%`, "text-neon-gold"],
                ["现金", `${pf.cash_pct}%`, "text-neon-cyan"],
                ["CRM 现仓", `${pf.positions.find((p) => p.ticker === "CRM")?.weight_pct ?? "-"}%`, "text-slate-700"],
              ].map(([l, v, c]) => (
                <div key={l} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <p className="text-[11px] text-slate-500">{l}</p>
                  <p className={`mt-1 font-mono text-lg font-bold ${c}`}>{v}</p>
                </div>
              ))}
            </div>
            <h4 className="mt-6 text-sm font-semibold text-slate-700">风险限额使用（治理阈值）</h4>
            <div className="mt-3 space-y-3.5">
              {limits.map(([label, v, cap]) => {
                const pct = Math.min(100, (v / cap) * 100);
                const over = v > cap;
                const hot = !over && v / cap > 0.85;
                return (
                  <div key={label}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-400">{label} ≤ {cap}%</span>
                      <span className={`font-mono ${over ? "text-neon-rose" : hot ? "text-neon-gold" : "text-slate-600"}`}>
                        {v.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                      <motion.div
                        initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: .8 }}
                        className={`h-full rounded-full ${over ? "bg-neon-rose" : hot ? "bg-neon-gold" : "bg-gradient-to-r from-blue-500 to-blue-400"}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <h4 className="mt-6 text-sm font-semibold text-slate-700">持仓 · {pf.positions.length}</h4>
            <table className="mt-2 w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2 text-left font-medium">标的</th><th className="py-2 text-left font-medium">行业</th><th className="py-2 text-right font-medium">权重</th>
              </tr></thead>
              <tbody>
                {pf.positions.map((p) => (
                  <tr key={p.ticker} className="border-b border-slate-100">
                    <td className="py-2 font-mono text-slate-700">{p.ticker}</td>
                    <td className="py-2 text-slate-400">{p.sector}</td>
                    <td className="py-2 text-right font-mono text-slate-600">{p.weight_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h4 className="mt-5 text-sm font-semibold text-slate-700">成交记录</h4>
            <p className="mt-2 font-mono text-xs leading-relaxed text-slate-500">
              {pf.fills.length
                ? pf.fills.map((f) => `${f.ticker} ${f.qty} @ $${f.price}（佣金 $${f.commission}）· ${fmtDateTime(f.at)}`).join("　")
                : "暂无成交"}
            </p>
          </>
        )}
      </div>

      {/* Order ticket */}
      <div className="space-y-6">
        <div className="glass p-6">
          <h2 className="text-lg font-semibold text-slate-900">提交模拟订单</h2>
          <p className="mt-1 text-xs text-slate-500">需要决策包的人工批准记录 · 确定性风险规则检查</p>
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs text-slate-400">批准记录</span>
              <input value={approvalId ?? ""} readOnly placeholder="批准后自动填入"
                className="field font-mono text-xs opacity-70" />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="mb-1.5 block text-xs text-slate-400">数量（股）</span>
                <input value={qty} onChange={(e) => setQty(e.target.value)} type="number" placeholder="如 3627" className="field font-mono" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs text-slate-400">限价</span>
                <input value={price} onChange={(e) => setPrice(e.target.value)} type="number" step="0.01" placeholder="如 275.40" className="field font-mono" />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={submitOrder} disabled={busy} className="btn-primary !py-2">检查风险并提交模拟订单</button>
              <button
                onClick={async () => {
                  if (!result) return setStatus("没有可对账的订单");
                  try {
                    const r = await api(`/v1/paper-orders/${result.intent.intent_id}/reconcile`, { method: "POST" });
                    setStatus(`对账完成：${r.status}（${r.message}）`);
                    load();
                  } catch (e: any) { setStatus(`失败：${e.message}`); }
                }}
                className="btn-ghost !py-2"
              >
                对账状态不明订单
              </button>
            </div>
            {status && <p className="text-xs text-slate-400">{status}</p>}
          </div>

          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className={`mt-5 rounded-xl border p-4 ${
                result.guard.allowed ? "border-neon-emerald/30 bg-neon-emerald/[.06]" : "border-neon-rose/30 bg-neon-rose/[.06]"
              }`}
            >
              <p className={`text-sm font-semibold ${result.guard.allowed ? "text-neon-emerald" : "text-neon-rose"}`}>
                {result.guard.allowed ? "风险检查通过" : "风险检查未通过"}
                {!result.guard.allowed && result.guard.reason_codes?.length ? ` · 原因码：${result.guard.reason_codes.join("；")}` : ""}
              </p>
              <ul className="mt-3 space-y-1.5">
                {result.guard.checks.map((c, i) => (
                  <li key={i} className="flex items-center gap-2 font-mono text-xs text-slate-600">
                    <span className={c.passed ? "text-neon-emerald" : "text-neon-rose"}>{c.passed ? "PASS" : "FAIL"}</span>
                    {c.rule}：{c.observed_value}（限 {c.limit_value}）
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </div>

        <div className="glass p-6">
          <h2 className="text-sm font-semibold text-slate-700">导出审计</h2>
          <p className="mt-1 text-xs text-slate-500">完整任务事件账本（JSON），可用于复核与交接。</p>
          <button
            onClick={async () => {
              const ev = await api(`/v1/audit/${taskId}`);
              const blob = new Blob([JSON.stringify(ev, null, 2)], { type: "application/json" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = `tracealpha-audit-${taskId}.json`;
              a.click();
            }}
            className="btn-ghost mt-4 !py-2"
          >
            导出任务审计（JSON）
          </button>
        </div>
      </div>
    </div>
  );
}
