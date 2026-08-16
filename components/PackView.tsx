"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import type { DecisionPack } from "@/lib/types";
import { api, fmtDateTime, severityZh, directionZh, driftZh, humanize, creatorName } from "@/lib/api";

export default function PackView({
  taskId,
  pack,
  onApproved,
}: {
  taskId: string;
  pack: DecisionPack;
  onApproved: (approvalId: string) => void;
}) {
  const [reviewer, setReviewer] = useState("risk-lead");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const sc = Object.fromEntries(pack.scenarios.map((s) => [s.kind, s]));

  const decide = async (decision: "approved" | "rejected" | "revision") => {
    setBusy(true);
    try {
      const a = await api<{ approval_id: string }>(`/v1/tasks/${taskId}/approve`, {
        method: "POST",
        body: JSON.stringify({ reviewer_id: reviewer || "risk-lead", decision, note: "" }),
      });
      if (decision === "approved") {
        onApproved(a.approval_id);
        setStatus("人工复核已通过，可以进入模拟评估。");
      } else {
        setStatus(decision === "revision" ? "已退回补充研究材料。" : "人工复核未通过。");
      }
    } catch (e: any) {
      setStatus(`失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="kicker">DECISION PACK</p>
            <h2 className="mt-1.5 text-xl font-bold text-slate-900">研究决策包</h2>
          </div>
          <span className={`chip ${pack.abstain ? "border-neon-rose/30 bg-neon-rose/10 text-neon-rose" : "border-neon-gold/30 bg-neon-gold/10 text-neon-gold"}`}>
            {pack.abstain ? "覆盖不足，已停止建议" : "等待人工复核"}
          </span>
        </div>
        <p className="mt-3 font-mono text-[11px] text-slate-500">
          {pack.instrument} · 资料截止 {fmtDateTime(pack.as_of)} · snapshot {pack.snapshot_hash?.slice(0, 24)}…
        </p>

        {/* Thesis vs counter-thesis */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} className={`rounded-xl border p-5 ${pack.abstain ? "border-neon-gold/25 bg-neon-gold/[.05]" : "border-neon-emerald/25 bg-neon-emerald/[.05]"}`}>
            <h3 className={`text-sm font-semibold ${pack.abstain ? "text-neon-gold" : "text-neon-emerald"}`}>{pack.abstain ? "研究状态" : "当前判断 · 支持"}</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
              {pack.abstain ? `暂停形成结论：${pack.abstain_reason}` : pack.thesis}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {pack.thesis_claim_ids.map((id) => (
                <span key={id} className="chip border-slate-200 bg-slate-50 font-mono text-[10px] text-slate-400">{id}</span>
              ))}
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="rounded-xl border border-neon-rose/25 bg-neon-rose/[.05] p-5">
            <h3 className="text-sm font-semibold text-neon-rose">{pack.abstain ? "覆盖限制" : "反方判断"}</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">{pack.counter_thesis}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {pack.counter_claim_ids.map((id) => (
                <span key={id} className="chip border-slate-200 bg-slate-50 font-mono text-[10px] text-slate-400">{id}</span>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Key metrics */}
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-xs text-slate-500">结论置信度</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{pack.confidence}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-xs text-slate-500">{pack.abstain ? "模拟仓位" : "建议模拟仓位"}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-neon-gold">
              {pack.suggested_position_pct == null ? "不生成" : `${pack.suggested_position_pct}%`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-xs text-slate-500">资料快照哈希</p>
            <p className="mt-1 font-mono text-sm font-semibold text-neon-cyan">{pack.snapshot_hash?.slice(0, 16)}…</p>
          </div>
        </div>

        {/* Scenarios */}
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {(["bull", "base", "bear"] as const).map((k, i) => (
            <motion.div
              key={k}
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .1 * i }}
              className={`rounded-xl border p-4 ${
                k === "bull" ? "border-neon-emerald/20 bg-neon-emerald/[.04]"
                : k === "bear" ? "border-neon-rose/20 bg-neon-rose/[.04]"
                : "border-slate-200 bg-slate-50"
              }`}
            >
              <h4 className={`font-mono text-xs font-bold tracking-widest ${
                k === "bull" ? "text-neon-emerald" : k === "bear" ? "text-neon-rose" : "text-slate-600"
              }`}>
                {sc[k]?.label ?? k.toUpperCase()}
              </h4>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{sc[k]?.price_path}</p>
              <p className="mt-2 text-xs text-slate-500">概率 {sc[k]?.probability_band}</p>
              <p className="mt-1 text-xs text-slate-500">失效：{sc[k]?.invalidation}</p>
            </motion.div>
          ))}
        </div>

        {/* Risk cards and no-action conditions */}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5">
            <h4 className="text-sm font-semibold text-slate-900">风险卡</h4>
            <ul className="mt-3 space-y-2.5">
              {pack.risks.map((r, i) => (
                <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed text-slate-600">
                  <span className={`chip shrink-0 ${
                    r.severity === "high" ? "border-neon-rose/30 bg-neon-rose/10 text-neon-rose"
                    : r.severity === "medium" ? "border-neon-gold/30 bg-neon-gold/10 text-neon-gold"
                    : "border-slate-300 bg-slate-50 text-slate-400"
                  }`}>{severityZh(r.severity)}</span>
                  <span>{humanize(r.description)} - <span className="text-slate-500">{humanize(r.mitigation)}</span></span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5">
            <h4 className="text-sm font-semibold text-slate-900">什么情况下不应行动</h4>
            <ul className="mt-3 space-y-2.5">
              {pack.no_action_conditions.map((n, i) => (
                <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed text-slate-600">
                  <span className="mt-0.5 shrink-0 font-mono text-[10px] text-slate-400">{String(i + 1).padStart(2, "0")}</span>{humanize(n)}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Authorized creator signals */}
        {pack.style_signals?.length > 0 && (
          <div className="mt-4 rounded-xl border border-neon-violet/20 bg-neon-violet/[.04] p-5">
            <h4 className="text-sm font-semibold text-slate-900">已授权观点信号 · 独立低权重</h4>
            <div className="mt-3 space-y-3">
              {pack.style_signals.map((s, i) => (
                <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                  <span className="font-mono text-xs text-neon-violet">{creatorName(s.source_id)}</span>
                  <span className="text-slate-500">v{s.skill_version}</span>
                  <span className={`chip ${
                    s.direction === "long" ? "border-neon-emerald/30 bg-neon-emerald/10 text-neon-emerald"
                    : s.direction === "short" ? "border-neon-rose/30 bg-neon-rose/10 text-neon-rose"
                    : "border-slate-300 bg-slate-50 text-slate-600"
                  }`}>{directionZh(s.direction)}</span>
                  <span className="font-mono text-xs text-slate-400">强度 {s.strength} · 权重上限 {s.max_weight_pct}% · 漂移 {driftZh(s.drift_status)}</span>
                  <p className="w-full text-xs text-slate-500">{humanize(s.rationale)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="mt-4 text-xs text-slate-500">{pack.disclaimer}</p>

        {pack.abstain ? (
          <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-400">
            此研究只保留实时数据摘要，不能审批进入模拟评估。补充所需数据后请重新创建研究任务。
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
            <input value={reviewer} onChange={(e) => setReviewer(e.target.value)} placeholder="审核人标识"
              className="field !w-auto flex-1 min-w-[160px] font-mono text-xs" />
            <button onClick={() => decide("approved")} disabled={busy} className="btn-primary !py-2">批准进入模拟评估</button>
            <button onClick={() => decide("revision")} disabled={busy} className="btn-ghost !py-2">退回补充</button>
            <button onClick={() => decide("rejected")} disabled={busy}
              className="btn-ghost !py-2 !border-neon-rose/30 !text-neon-rose hover:!bg-neon-rose/10">拒绝</button>
            {status && <span className="text-xs text-slate-400">{status}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
