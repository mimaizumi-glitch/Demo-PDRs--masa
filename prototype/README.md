# FleetOps — Command Queue Status (Prototype)

A self-contained, backend-free prototype that visualizes the lifecycle of route
override commands so warehouse operators get clear feedback after sending. Built
to demo the MVP described in **PRD: FleetOps コマンドレイテンシ解消**.

## Why

During shift changes (6am / 2pm / 10pm), 3+ operators send route override
commands within ~30 seconds. Under load the queue backs up, response time
degrades (from <1s to 4–8s), and operators cannot tell whether a command was
**queued, processing, confirmed, or failed** — so they resend, creating
duplicate and conflicting commands. This erodes trust and blocks FleetOps'
renewal / Kansas City & Memphis expansion.

## What it shows (PRD requirements)

- **Status display (Must):** every command shows `Queued → Processing → Confirmed | Failed` with color-coded badges.
- **Immediate receipt feedback (Must):** on send, an instant "received / queued" confirmation appears.
- **Conflict / duplicate warning (Must):** re-sending to the same robot within 30s prompts a confirm step before sending; overrides are tagged `CONFLICT OVERRIDE`.
- **Logging & metrics (Must):** an activity log records every transition; the health panel shows queue depth, average wait (vs a demo 2.0s target), and failure rate.
- **Queue depth / wait indicator (Should):** live in the "Queue health" panel.
- **Shift-change (high load) mode:** toggle to simulate longer delays and a higher failure rate — reproduces the pain point for the demo.

## Run

No build step or dependencies. Open `index.html` in a browser, or serve locally:

```bash
cd prototype
python3 -m http.server 8000
# then open http://localhost:8000
```

## Demo script

1. Send a command to `RBT-01` — see the instant receipt and `Queued → Processing → Confirmed`.
2. Immediately send another command to `RBT-01` — a **conflict warning** appears; choose *Cancel* or *Send anyway*.
3. Toggle **Shift-change (high load) mode** and send several commands — watch delays grow, some go **Failed** with a reason and a suggested next action (Resend / check robot / escalate), and the failure-rate metric climb.

## Scope / assumptions (from the approved plan defaults)

- Single HTML + vanilla JS/CSS, no framework or backend.
- Command processing is **simulated** with timers (no real queue-state API).
- Conflict window: **30s**; warning is a pre-send confirmation step.
- Wait-time target shown is a **demo value of 2.0s** (from the Jira expectation; not an agreed SLO).
- UI language: **English** (FleetOps sites are Kansas City / Memphis).

## Out of scope

Real backend / public queue-status API (Could), priority routing (Could),
production auth, and real SLO enforcement.
