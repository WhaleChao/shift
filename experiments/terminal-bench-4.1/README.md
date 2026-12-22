# Which of four patches should we ship?

[Shift](https://github.com/chen9965/shift) · Terminal-Bench 4.1.0 · three selected CPU tasks · one frozen submission per task and arm.

The research runner solved the same two tasks as Arena V5. A single Flash run in the earlier pilot solved neither of those tasks. The new runner used fewer metered tokens than V5 and took less time to choose patches. It also regressed on the unsolved task. This sample cannot establish a leaderboard score or isolate a causal effect of parallelism.

| Task | Historical single | Historical V5 | V7 research | Frozen V7 choice |
|---|---:|---:|---:|---|
| session-window-debug | 8/9 | 8/9 | 6/9 | R |
| wal-recovery-ordering | 95/97 | 97/97 | 97/97 | R |
| mvcc-lsm-compaction | 11/15 | 15/15 | 15/15 | B |
| **Tasks with verifier reward 1** | **0/3** | **2/3** | **2/3** | |

Each cell above the total counts individual verifier checks. Only the submitted patch's reward counts toward solved tasks. We grade alternative patches separately. We never replace a submission with a better replay.

## What the agents did

Two implementers used the same model, one tracing the symptom and the other deriving invariants. A third worker wrote checks from the original task without seeing either patch. A reviewer could request distinguishing checks. The solver ran checks in isolation on the unmodified project and candidates. It could accept a repair (R) if it gained a passing check without losing a previously passing one. The harness then froze a patch hash before generating C and D for a separate study.

On session-window-debug, the repair improved local checks from 7/10 to 9/10 while verifier checks went from 7/9 to 6/9. Every available patch missed at least one official check. The next experiment should test the authors' *expectations* against an independent reference before using a proposed check to accept a repair. A separate exploratory attempt with a contract reviewer reached 7/9 and remains outside the primary score.

On wal-recovery-ordering, A and B both passed. The independent checks alone would rank C ahead of both if C and D were included. C missed one official check. Wider search can make the selector less reliable.

## Candidate count

| Drafts per subset | Selection passed | Any draft passed |
|---:|---:|---:|
| 1 | 5/12 | 5/12 |
| 2 | 8/18 | 11/18 |
| 3 | 5/12 | 8/12 |
| 4 | 1/3 | 2/3 |

For each task we enumerate overlapping subsets of A, B, C and D. The selection rule prefers a nonempty patch, fewer original checks broken, more independent checks passed, fewer changed bytes, then candidate ID. It sees no official grades. The last column shows the ceiling if a selector always knew which candidate passed. These subsets share the same drafts and checks. They do not measure independent trials, wall time at different concurrency levels, or the full reviewer and repair policy. Width one represents a draft from this pool. The historical single agent used a different policy.

## Accounting

| Scope | Metered tokens | List equivalent | Go allowance equivalent | Sum of solve seconds |
|---|---:|---:|---:|---:|
| Historical single | 1,410,905 | $0.07175196 | $0.04305119 | 1,064.910 |
| Historical V5 | 24,802,947 | $1.08838821 | $0.65303294 | 6,888.380 |
| V7 through selection | 16,244,629 | $0.60995169 | $0.36597105 | 5,314.932 |
| C and D study only | 7,980,174 | $0.30468649 | $0.18281188 | — |

V7 including C and D used $0.91463818 in recorded list equivalents. Two interrupted responses have unknown usage. The extra session-window diagnostic used 3,342,756 tokens and $0.16754716 list equivalent. The combined recorded V7 research spend is $1.08218534 list equivalent or $0.64931118 of Go allowance. These are alternative measures. Neither is a cash invoice. Reported solve seconds sum per-task time to selection, excluding additional drafts, grading and replays. Tasks overlap in real time.

## Recount

Run `node experiments/terminal-bench-4.1/recount.mjs` from the repository root with Node 24. The [ledger](ledger.json) provides per-task rewards, candidate patch digests, independent check vectors and usage. The script recounts recorded outcomes offline. It does not call a provider, rerun the benchmark, or independently authenticate the original jobs.

The [benchmark revision](https://github.com/harbor-framework/terminal-bench/tree/4070d6cef56a7d20cb5dc98d5e10ada88a6b9440) and task checksums match across arms. Git baseline IDs differ across rebuilt environments, so byte-identical starting trees were not verified. The OpenCode Go catalog identified DeepSeek V4.1 Flash 1214. The serving weights were not independently verified. The historical single agent used a 45-step, 900-second loop. V5 used its own worker budgets. V7 allowed 75 steps per implementer and 24 per checker, with native task limits. There was no common 30-minute cutoff. These research engines are separate from the desktop presets in Shift v0.4.0. The engine identifiers in the ledger record the research snapshots.

The design draws on [CodeMonkeys](https://arxiv.org/abs/2501.14723) for execution-based selection and [Agentless](https://arxiv.org/abs/2407.01489) for reproduction and regression checks.
