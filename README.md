# Solo Biller

Local-first medical billing simulator built with React + Vite.

## Run

```bash
npm install
npm run dev
```

## V2 Agent-Owned Full Cycle

`🤖 Agent Autopilot (V2)` adds an autonomous revenue-cycle simulation while preserving all existing V1 workflows.

### What V2 includes

- Full-cycle staged simulator:
  - Ingest
  - Pre-bill validation
  - Claim submission
  - Denial triage
  - Appeal drafting
  - Payment posting
  - Follow-up
- Policy engine tiers:
  - `GREEN`: auto-execute
  - `YELLOW`: notify + continue unless paused
  - `RED`: requires human approval
- Configurable policy thresholds for amount and confidence.
- Front-end action queue model with:
  - `id`, `patient`, `payer`, `amount`, `stage`, `confidence`, `riskTier`, `status`, `reason`, `createdAt`
- Controls:
  - `Run Autopilot`
  - `Pause/Resume Autopilot`
  - `Approve all RED tasks`
  - `Retry failed tasks`
- V2 KPIs:
  - Auto-resolved claims
  - Human interventions
  - Estimated leakage prevented
  - Cycle time saved (hours)
- Audit log panel with timestamped decision rationale.

### Usage notes

- V2 is entirely local and deterministic (no API keys or external services).
- The queue is seeded from open claims and updates as claim statuses change.
- If a RED task is blocked, use `Approve all RED tasks` to release it back to execution.
- Failed tasks can be re-queued with `Retry failed tasks`.

## Build

```bash
npm run build
```
