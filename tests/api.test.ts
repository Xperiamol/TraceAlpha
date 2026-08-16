import { describe, expect, it, vi, afterEach } from "vitest";
import { api, agentZh, fmtDateTime, humanize, creatorName, stanceZh } from "@/lib/api";

describe("display helpers", () => {
  it("formats ISO timestamps compactly", () => {
    expect(fmtDateTime("2026-08-16T05:18:40Z")).toBe("2026-08-16 05:18");
  });

  it("falls back to a dash for missing timestamps", () => {
    expect(fmtDateTime(undefined)).toBe("—");
  });

  it("maps agent ids in both naming conventions", () => {
    expect(agentZh("planner")).toBe("研究计划");
    expect(agentZh("decision_composer")).toBe("决策包生成");
    expect(agentZh("Unknown")).toBe("Unknown");
  });

  it("rewrites internal jargon for readers", () => {
    expect(humanize("Policy Guard blocked: fail closed")).toBe(
      "确定性风险规则 blocked: 停止并等待复核"
    );
    expect(humanize("MomentumWeekly Skill drift watch")).toContain("MomentumWeekly 授权观点");
    expect(humanize(null)).toBe("");
  });

  it("resolves creator display names", () => {
    expect(creatorName("creator-alpha-notes")).toBe("AlphaNotes");
    expect(creatorName("creator-other")).toBe("creator-other");
  });

  it("maps stances", () => {
    expect(stanceZh("support")).toBe("支持");
    expect(stanceZh("oppose")).toBe("反对");
  });
});

describe("api fetch wrapper", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns parsed JSON on success and sends demo role header", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true, task_id: "t1" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);
    const data = await api<{ ok: boolean }>("/v1/tasks", { method: "POST", body: "{}" });
    expect(data.ok).toBe(true);
    const [, init] = (fetchMock.mock.calls[0] ?? []) as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ "X-Demo-Role": "reviewer" });
  });

  it("throws the FastAPI detail string on error responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ detail: "dataset hash mismatch" }), { status: 422 })
      )
    );
    await expect(api("/v1/datasets/validate", { method: "POST", body: "{}" })).rejects.toThrow(
      "dataset hash mismatch"
    );
  });
});
