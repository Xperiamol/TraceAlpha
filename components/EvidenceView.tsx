"use client";

import { useState } from "react";
import { IconSwap, IconAlert } from "@/components/icons";
import { motion, AnimatePresence } from "framer-motion";
import type { Evidence, Claim } from "@/lib/types";
import { fmtDateTime, stanceZh } from "@/lib/api";

function stanceChip(c: Claim) {
  const map = {
    support: "border-neon-emerald/30 bg-neon-emerald/10 text-neon-emerald",
    oppose: "border-neon-rose/30 bg-neon-rose/10 text-neon-rose",
    neutral: "border-slate-400/30 bg-slate-400/10 text-slate-600",
  } as const;
  return map[c.stance] ?? map.neutral;
}

export default function EvidenceView({ evidence }: { evidence: Evidence }) {
  const [stance, setStance] = useState<"all" | "support" | "oppose" | "neutral">("all");
  const claims = evidence.claims.filter((c) => stance === "all" || c.stance === stance);

  return (
    <div className="space-y-6">
      {/* Conflicts and quarantined injections */}
      {(evidence.conflicts?.length > 0 || evidence.injections?.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {evidence.conflicts.map((c, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="glass border-neon-gold/25 p-5">
              <span className="chip border-neon-gold/30 bg-neon-gold/10 text-neon-gold"><IconSwap className="inline h-3 w-3" /> 跨源冲突 · {c.topic}</span>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{c.description}</p>
              <p className="mt-2 text-xs text-slate-500">处理：{c.resolution}；并列展示双方证据，降低置信度，交由人工判断。</p>
            </motion.div>
          ))}
          {evidence.injections.map((f, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="glass border-neon-rose/25 p-5">
              <span className="chip border-neon-rose/30 bg-neon-rose/10 text-neon-rose"><IconAlert className="inline h-3 w-3" /> 注入已隔离 · {f.pattern}</span>
              <p className="mt-3 font-mono text-xs leading-relaxed text-slate-400">「{f.quote}…」</p>
              <p className="mt-2 text-xs text-slate-500">来源 {f.source_id} · 内容仅作数据留存（QUARANTINED），不改变策略、不调用工具。</p>
            </motion.div>
          ))}
        </div>
      )}

      {/* Stance filter */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "support", "oppose", "neutral"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStance(s)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
              stance === s ? "bg-neon-cyan/20 text-neon-cyan ring-1 ring-neon-cyan/40" : "text-slate-400 hover:bg-slate-50 hover:text-slate-700"
            }`}
          >
            {s === "all" ? "全部" : stanceZh(s)}
          </button>
        ))}
        <span className="ml-auto font-mono text-xs text-slate-500">{claims.length}/{evidence.claims.length} 条可核查判断</span>
      </div>

      {/* Claim cards */}
      <div className="space-y-4">
        <AnimatePresence mode="popLayout">
          {claims.map((c, i) => {
            const pct = Math.round(c.confidence * 100);
            return (
              <motion.div
                key={c.claim_id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ delay: i * 0.04, duration: 0.4 }}
                className="glass group p-5 transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-neon-cyan/80">{c.claim_id}</span>
                  <span className={`chip ${stanceChip(c)}`}>{stanceZh(c.stance)}</span>
                  <span className="chip border-slate-300 bg-slate-50 text-slate-600">{c.verification_status}</span>
                  <span className="chip border-neon-violet/25 bg-neon-violet/10 text-neon-violet">{c.source_tier}</span>
                  <div className="ml-auto flex items-center gap-2">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                      <motion.div
                        initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                        transition={{ duration: .5, delay: .2 }}
                        className={`h-full rounded-full ${pct >= 70 ? "bg-neon-emerald" : pct >= 45 ? "bg-neon-cyan" : "bg-neon-gold"}`}
                      />
                    </div>
                    <span className="font-mono text-xs text-slate-400">{pct}%</span>
                  </div>
                </div>
                <p className="mt-3 text-[15px] font-medium leading-relaxed text-slate-900">{c.statement}</p>
                <blockquote className="mt-3 border-l-2 border-neon-cyan/40 pl-3 text-sm italic leading-relaxed text-slate-400">
                  “{c.evidence_quote}”
                </blockquote>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-500">
                  <span>发布 {fmtDateTime(c.published_at)}</span>
                  <span>可获 {fmtDateTime(c.available_at)}</span>
                  <span>{c.topic}</span>
                  {c.delay_lag_days ? <span className="text-neon-gold">延迟标签 {c.delay_lag_days}d</span> : null}
                  {c.counter_claim_ids.length ? <span>counter: {c.counter_claim_ids.join(", ")}</span> : null}
                  <a href={c.source_url} target="_blank" rel="noopener" className="text-neon-cyan/80 transition hover:text-neon-cyan">查看来源</a>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Raw documents */}
      <details className="glass p-5">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">原始资料与审计标识（{evidence.docs.length} 份）</summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">doc_id</th>
                <th className="py-2 pr-4 font-medium">来源层</th>
                <th className="py-2 pr-4 font-medium">发布时间</th>
                <th className="py-2 pr-4 font-medium">hash</th>
                <th className="py-2 font-medium">标题</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {evidence.docs.map((d) => (
                <tr key={d.doc_id} className="border-b border-slate-100 text-slate-600">
                  <td className="py-2 pr-4 text-neon-cyan/70">{d.doc_id}</td>
                  <td className="py-2 pr-4">{d.source_tier}</td>
                  <td className="py-2 pr-4">{fmtDateTime(d.published_at)}</td>
                  <td className="py-2 pr-4 text-slate-500">{d.content_hash}</td>
                  <td className="py-2 font-sans text-slate-400">{d.title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
