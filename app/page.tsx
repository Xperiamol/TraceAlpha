"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import ParticleField from "@/components/ParticleField";
import { Reveal, CountUp } from "@/components/motion";
import { IconSwap, IconClock, IconLayers, IconArrow } from "@/components/icons";

const ease = [0.21, 0.65, 0.35, 1] as const;

function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-slate-950/75 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
            Tα
          </span>
          <span className="text-[15px] font-semibold tracking-wide text-slate-50">
            Trace<span className="text-cyan-300">Alpha</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/research/demo" className="hidden text-sm text-slate-400 transition hover:text-cyan-200 sm:inline">
            模拟演示
          </Link>
          <Link href="/settings/api" className="hidden text-sm text-slate-400 transition hover:text-cyan-200 md:inline">模型 API</Link>
          <Link href="/studio" className="btn-primary !py-2">
            开始真实研究
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative flex min-h-[100dvh] items-center overflow-hidden pt-16">
      <ParticleField className="opacity-15" />
      <div
        className="absolute inset-0 bg-grid-fade opacity-50 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,#000,transparent)]"
        style={{ backgroundSize: "44px 44px" }}
      />
      <div className="relative mx-auto grid w-full max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[.88fr_1.12fr] lg:items-center">
        <div>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4, ease }} className="kicker">
            可追溯金融研究系统
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45, delay: .1, ease }}
            className="mt-5 text-5xl font-semibold leading-[1.08] tracking-tight text-slate-50 md:text-6xl"
          >
            让每一个研究结论，
            <br />
            都回到<span className="text-cyan-300">证据</span>。
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45, delay: .2, ease }}
            className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 md:text-lg"
          >
            TraceAlpha 把材料、时间边界、支持与反方依据放进同一份研究记录。结果不是一段无法追问的答案，
            而是可复核、可停止、等待人工判断的决策包。
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45, delay: .3, ease }}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <Link href="/studio" className="btn-primary">
              开始真实研究 <IconArrow />
            </Link>
            <Link href="/research/demo" className="btn-ghost">
              观看模拟演示
            </Link>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: .94, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: .55, delay: .3, ease }}
          className="relative hidden lg:block"
        >
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl shadow-cyan-950/30">
            <Image src="/images/research-workspace.png" alt="TraceAlpha 研究工作台界面" width={1400} height={1050} priority className="aspect-[4/3] w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent p-6">
              <p className="font-mono text-xs text-cyan-200">DECISION PACK / HUMAN REVIEW REQUIRED</p>
            </div>
          </div>
        </motion.div>
      </div>

    </section>
  );
}

function MethodSection() {
  const items = [
    { icon: <IconLayers className="h-5 w-5" />, title: "材料快照", desc: "锁定本次研究允许使用的来源与内容哈希，任何结论都能回到当时的材料。" },
    { icon: <IconClock className="h-5 w-5" />, title: "点时边界", desc: "区分发布时间与研究时点，暴露可能的前视偏差，而不是让它悄悄溜进结论。" },
    { icon: <IconSwap className="h-5 w-5" />, title: "冲突并列", desc: "支持、反对与中性依据同时可见，不用单一结论覆盖分歧，置信度如实下降。" },
  ];
  return (
    <section id="method" className="relative mx-auto max-w-7xl px-6 py-28">
      <Reveal>
        <p className="kicker">证据不是附录，而是研究结果的一部分</p>
        <h2 className="mt-4 max-w-2xl text-4xl font-bold leading-tight tracking-tight text-slate-900">
          答案如何形成，
          <br />
          就如何被复核。
        </h2>
      </Reveal>
      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {items.map((it, i) => (
          <Reveal key={it.title} delay={i * 0.12}>
            <div className="glass group relative h-full overflow-hidden p-7 transition duration-300 hover:-translate-y-1.5 hover:border-blue-300">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600">
                {it.icon}
              </span>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">{it.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{it.desc}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function PipelineSection() {
  const stages = [
    ["01", "输入", "研究问题、允许来源与风险上限，固定在同一份任务快照"],
    ["02", "处理", "披露 / 行情 / 新闻 / 授权观点多路核对，逐条登记账本"],
    ["03", "校验", "原文、数值、时间与跨源冲突逐一检查，问题显式留下"],
    ["04", "输出", "决策包与证据账本，从最后判断一路回到任务创建材料"],
  ];
  return (
    <section id="pipeline" className="relative overflow-hidden border-y border-slate-100 bg-slate-50 py-28">
      <ParticleField density={0.00005} interactive={false} className="opacity-15" />
      <div className="relative mx-auto max-w-7xl px-6">
        <Reveal>
          <p className="kicker">输入 · 处理 · 输出，全程可追溯</p>
          <h2 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">一项研究，一条完整的处理链。</h2>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-4">
          {stages.map(([n, t, d], i) => (
            <Reveal key={n} delay={i * 0.1}>
              <div className="glass relative h-full p-6">
                <span className="font-mono text-xs text-blue-600">{n}</span>
                <h3 className="mt-3 text-base font-semibold text-slate-900">{t}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.2}>
          <div className="glass mt-8 flex flex-wrap items-center justify-between gap-6 p-8">
            {[
              { v: 13, l: "可核查判断 / 次" },
              { v: 4, l: "来源层同时核对" },
              { v: 100, l: "% 结论绑定原文", suffix: "%" },
              { v: 1, l: "人工复核门" },
            ].map((s) => (
              <div key={s.l} className="min-w-[140px]">
                <p className="font-mono text-4xl font-bold text-slate-900">
                  <CountUp to={s.v} suffix={s.suffix ?? ""} />
                </p>
                <p className="mt-1.5 text-xs text-slate-500">{s.l}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function RecordSection() {
  return (
    <section id="record" className="mx-auto max-w-7xl px-6 py-28">
      <div className="grid items-center gap-14 lg:grid-cols-2">
        <Reveal>
          <p className="kicker">研究记录</p>
          <h2 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-slate-900">
            从输入到决策包，
            <br />
            每一步都有去处。
          </h2>
          <div className="mt-10 space-y-7">
            {[
              ["复核", "人工决定是否进入 Paper 模拟", "研究系统不替代审批；没有人工确认，不会进入下一步。"],
              ["停止", "资料过期即停止形成结论", "宁可没有答案，也不要一个混入过期信息的答案。"],
              ["交接", "团队可接手的完整记录", "任何人都可以从最后的判断，一路回到任务创建时的材料。"],
            ].map(([k, t, d], i) => (
              <Reveal key={k} delay={i * 0.1}>
                <div className="flex gap-5">
                  <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 font-mono text-xs text-amber-700">
                    {k}
                  </span>
                  <div>
                    <h3 className="font-semibold text-slate-900">{t}</h3>
                    <p className="mt-1 text-sm text-slate-600">{d}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.15}>
          <div className="glass overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <span className="font-mono text-[11px] text-slate-500">RESEARCH LEDGER · 事件账本</span>
              <span className="chip border-emerald-200 bg-emerald-50 text-emerald-700">LIVE</span>
            </div>
            <div className="space-y-0 p-2 font-mono text-[11.5px] leading-relaxed">
              {[
                ["Planner", "任务快照已锁定 · hash 9f3c…e77d", "text-slate-600"],
                ["FilingAgent", "10-Q 摘要产出 3 条支持判断", "text-blue-700"],
                ["MarketAgent", "RSI 61 · 快照新鲜度 PASS", "text-slate-600"],
                ["NewsAgent", "近 7 日新闻产出 2 条中性判断", "text-slate-600"],
                ["CreatorAgent", "注入内容已隔离 QUARANTINED", "text-amber-700"],
                ["Verifier", "跨源冲突 1 对，并列保留", "text-amber-700"],
                ["Composer", "决策包已生成 · 等待人工复核", "text-emerald-700"],
              ].map(([a, t, c], i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.12 * i, duration: 0.5 }}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-slate-50"
                >
                  <span className="w-24 shrink-0 text-blue-600">{a}</span>
                  <span className={c}>{t}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function SafetySection() {
  const items = [
    ["资料过期", "停止形成结论，要求更新材料。", "border-red-200 bg-red-50 text-red-700"],
    ["证据冲突", "保留双方依据，降低判断置信度。", "border-amber-200 bg-amber-50 text-amber-700"],
    ["高风险动作", "没有人工复核，只能停留在 Paper-only。", "border-blue-200 bg-blue-50 text-blue-700"],
  ];
  return (
    <section id="safety" className="border-t border-slate-100 bg-slate-50 py-28">
      <div className="mx-auto max-w-7xl px-6">
        <Reveal>
          <p className="kicker">控制先于自动化</p>
          <h2 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">
            能安全停止，才适合进入金融流程。
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {items.map(([t, d, c], i) => (
            <Reveal key={t} delay={i * 0.1}>
              <div className="glass h-full p-7 transition hover:-translate-y-1">
                <span className={`chip ${c}`}>FAIL-SAFE</span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{t}</h3>
                <p className="mt-2 text-sm text-slate-600">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-100 py-14">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-6 text-center">
        <p className="text-lg text-slate-700">每一个判断，都应当能够回到当时的材料。</p>
        <div className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-xs text-slate-500">
          <span>TraceAlpha</span>
          <span>无界应用 · 赛题三：AI+金融</span>
          <span>CRM 合成样例 · Paper-only · 2026</span>
        </div>
      </div>
    </footer>
  );
}

export default function Landing() {
  return (
    <main className="landing">
      <Nav />
      <Hero />
      <MethodSection />
      <PipelineSection />
      <RecordSection />
      <SafetySection />
      <Footer />
    </main>
  );
}
