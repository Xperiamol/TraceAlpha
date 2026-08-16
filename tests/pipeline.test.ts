import { describe, expect, it } from "vitest";
import { AGENT_ORDER, deriveAgentStates, normalizeAgent } from "@/lib/pipeline";

// A realistic ledger fragment (snake_case ids as produced by the backend).
const TIMELINE = [
  { agent: "planner" },
  { agent: "filing_agent" },
  { agent: "market_agent" },
  { agent: "news_agent" },
  { agent: "creator_agent" },
  { agent: "verifier" },
  { agent: "decision_composer" },
].map((e, i) => ({ ...e, seq: i }));

describe("normalizeAgent", () => {
  it("maps backend snake_case ids onto pipeline node keys", () => {
    expect(normalizeAgent("planner")).toBe("Planner");
    expect(normalizeAgent("decision_composer")).toBe("Composer");
    expect(normalizeAgent("policy_guard")).toBe("PolicyGuard");
  });

  it("passes through already-canonical and unknown keys", () => {
    expect(normalizeAgent("Planner")).toBe("Planner");
    expect(normalizeAgent("something_new")).toBe("something_new");
  });
});

describe("deriveAgentStates", () => {
  it("keeps everything pending while loading (null timeline)", () => {
    const s = deriveAgentStates(null, -2);
    for (const a of AGENT_ORDER) expect(s[a]).toBe("pending");
  });

  it("keeps everything pending when data just arrived (idx = -1)", () => {
    const s = deriveAgentStates(TIMELINE, -1);
    for (const a of AGENT_ORDER) expect(s[a]).toBe("pending");
  });

  it("marks the in-flight agent active and prior agents done", () => {
    const s = deriveAgentStates(TIMELINE, 2); // events 0..1 revealed, event 2 in flight
    expect(s.Planner).toBe("done");
    expect(s.FilingAgent).toBe("done");
    expect(s.MarketAgent).toBe("active");
    expect(s.NewsAgent).toBe("pending");
    expect(s.Composer).toBe("pending");
  });

  it("closes absent agents (PolicyGuard) once the replay completes", () => {
    const s = deriveAgentStates(TIMELINE, TIMELINE.length);
    for (const a of AGENT_ORDER) expect(s[a]).toBe("done");
  });

  it("handles partial ledgers that skip agents", () => {
    const partial = [{ agent: "planner" }, { agent: "verifier" }];
    const mid = deriveAgentStates(partial, 1);
    expect(mid.Planner).toBe("done");
    expect(mid.Verifier).toBe("active");
    expect(mid.Composer).toBe("pending");
    const end = deriveAgentStates(partial, 2);
    expect(end.Composer).toBe("done");
  });
});
