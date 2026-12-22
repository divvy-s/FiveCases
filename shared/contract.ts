export type Source = 'jira' | 'sample';
export type Lens = 'repeat' | 'permission' | 'scope' | 'general';
export type Move = 'act' | 'verify' | 'hold' | 'escalate';
export type Condition = 'blank' | 'cutoff';
export type ChallengeRequest = Readonly<{ sessionId: string; condition: Condition }>;
export type Stance = 'keep' | 'change' | 'unsure';
export type Treatment = 'removed' | 'unconfirmed';
export type Pin = 'E1' | 'E2' | 'E3';
export type LateId = 'L1' | 'L2' | 'L3';
export type Evidence<Id extends Pin | LateId> = Readonly<{ id: Id; at: string; text: string }>;

export type EarlyCase = Readonly<{
  index: number;
  cutoff: string;
  evidence: readonly Evidence<Pin>[];
}>;
export type Reveal = Readonly<{
  index: number;
  later: readonly Evidence<LateId>[];
  omitted: boolean;
  issueKey?: string;
  lens: Lens;
  compareWithFirst: boolean;
  conditions?: readonly Condition[];
  difference?: readonly [string, string];
}>;

export type DiscoverRequest =
  | Readonly<{ source: 'jira'; window: 'recent' | 'wide' }>
  | Readonly<{ source: 'sample'; window: 'recent' }>;
export type OpenRequest = Readonly<{ sessionId: string; index: number }>;
export type Choice = Readonly<{ move: Move; pin: Pin; stance: Stance }>;
export type RevealRequest = OpenRequest & Choice;
export type Discovery = Readonly<{
  sessionId: string;
  source: Source;
  count: 1 | 2 | 3 | 4 | 5;
  expiresAt: string;
  case: EarlyCase;
}>;

export type Result<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; code: 'RATE_LIMITED'; retryAfterSeconds?: number }>
  | Readonly<{ ok: false; code: 'NO_MATCH' | 'EMPTY' | 'AUTH' | 'UNAVAILABLE' | 'EXPIRED' | 'RETRY' | 'INVALID' | 'CONFLICT' }>;

export type CaseMethods = {
  discoverRelated: (input: Record<string, never>) => Result<Discovery>;
  checkRelated: (input: OpenRequest) => Result<{ verified: true }>;
  discover: (input: DiscoverRequest) => Result<Discovery>;
  open: (input: OpenRequest) => Result<Readonly<{ case: EarlyCase }>>;
  challenge: (input: ChallengeRequest) => Result<Readonly<{ case: EarlyCase }>>;
  reveal: (input: RevealRequest) => Result<Reveal>;
};
