/**
 * Pure helpers that derive the immersive processing-pipeline state from the
 * backend event ledger. Kept free of React so they are unit-testable.
 */

export const AGENT_ORDER = [
  "Planner",
  "FilingAgent",
  "MarketAgent",
  "NewsAgent",
  "CreatorAgent",
  "Verifier",
  "PolicyGuard",
  "Composer",
] as const;

export type AgentKey = (typeof AGENT_ORDER)[number];
export type AgentState = "pending" | "active" | "done";

export type LedgerEvent = { agent: string };

/** Map backend snake_case agent ids onto pipeline node keys. */
const AGENT_ALIASES: Record<string, AgentKey> = {
  planner: "Planner",
  filing_agent: "FilingAgent",
  market_agent: "MarketAgent",
  news_agent: "NewsAgent",
  creator_agent: "CreatorAgent",
  verifier: "Verifier",
  decision_composer: "Composer",
  policy_guard: "PolicyGuard",
};

/** Normalize any backend agent identifier to a pipeline node key. */
export function normalizeAgent(agent: string): AgentKey | string {
  return AGENT_ALIASES[agent] ?? agent;
}

/**
 * Derive per-agent node states for a replay position.
 *
 * @param timeline  full ordered ledger for the task
 * @param replayIdx number of events already revealed by the replay
 *                  (-2 = loading, -1 = data ready / idle, >= length = complete)
 */
export function deriveAgentStates(
  timeline: LedgerEvent[] | null,
  replayIdx: number
): Record<AgentKey, AgentState> {
  const states = Object.fromEntries(
    AGENT_ORDER.map((a) => [a, "pending"])
  ) as Record<AgentKey, AgentState>;
  if (!timeline) return states;

  const revealed = timeline.slice(0, Math.max(0, replayIdx));
  const seen = new Set(revealed.map((e) => normalizeAgent(e.agent)));
  const complete = replayIdx >= timeline.length;

  for (const agent of AGENT_ORDER) {
    if (seen.has(agent)) states[agent] = "done";
    else if (complete) states[agent] = "done"; // agents absent from ledger (e.g. PolicyGuard) still close out
  }

  if (!complete && replayIdx >= 0 && timeline[replayIdx]) {
    const next = normalizeAgent(timeline[replayIdx].agent);
    if (next in states) states[next as AgentKey] = "active";
  }
  return states;
}
