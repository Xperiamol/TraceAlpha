export type Dataset = {
  dataset_id: string;
  dataset_hash: string;
  title: string;
  source_count: number;
  manifest: any;
  filename?: string;
};

export type TaskCreated = {
  task_id: string;
  followup_question?: string | null;
  blocked_reason?: string | null;
};

export type TimelineEvent = {
  event_id: string;
  ts: string;
  agent: string;
  title: string;
  detail?: string;
  status: string;
  duration_ms: number;
};

export type Claim = {
  claim_id: string;
  statement: string;
  evidence_quote: string;
  stance: "support" | "oppose" | "neutral";
  verification_status: string;
  confidence: number;
  source_tier: string;
  source_id: string;
  source_url: string;
  published_at: string;
  available_at: string;
  topic: string;
  delay_lag_days?: number;
  counter_claim_ids: string[];
};

export type Evidence = {
  claims: Claim[];
  conflicts: { topic: string; description: string; resolution: string }[];
  injections: { pattern: string; source_id: string; quote: string }[];
  docs: {
    doc_id: string;
    source_tier: string;
    published_at: string;
    content_hash: string;
    title: string;
  }[];
};

export type Scenario = {
  kind: "bull" | "base" | "bear";
  label: string;
  price_path: string;
  probability_band: string;
  invalidation: string;
};

export type DecisionPack = {
  instrument: string;
  as_of: string;
  thesis: string;
  counter_thesis: string;
  thesis_claim_ids: string[];
  counter_claim_ids: string[];
  confidence: string;
  suggested_position_pct: number | null;
  snapshot_hash: string;
  scenarios: Scenario[];
  risks: { severity: string; description: string; mitigation: string }[];
  no_action_conditions: string[];
  style_signals: {
    source_id: string;
    skill_version: string;
    direction: string;
    strength: string;
    max_weight_pct: number;
    drift_status: string;
    rationale: string;
  }[];
  disclaimer: string;
  abstain?: boolean;
  abstain_reason?: string;
  last_price_hint?: number;
};

export type Portfolio = {
  account: string;
  nav_usd: number;
  current_drawdown_pct: number;
  cash_pct: number;
  total_exposure_pct: number;
  software_sector_pct: number;
  positions: { ticker: string; sector: string; weight_pct: number }[];
  fills: { ticker: string; qty: number; price: number; commission: number; at: string }[];
  risk_limits: {
    single_name_max_pct: number;
    industry_max_pct: number;
    total_exposure_max_pct: number;
  };
};

export type GuardCheck = {
  rule: string;
  passed: boolean;
  observed_value: string;
  limit_value: string;
  reason_code?: string;
};

export type OrderResult = {
  intent: { intent_id: string };
  guard: { allowed: boolean; checks: GuardCheck[]; messages?: string[]; reason_codes?: string[] };
  order?: { order_id: string; qty: number; price: number } | null;
};
