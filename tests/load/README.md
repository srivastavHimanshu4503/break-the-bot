# Event-day rehearsal (load test)

`rehearsal.py` plays a whole event with many players at once against a local test stack,
then checks response times and that the leaderboard agrees with what the players did. It
uses the deterministic scripted model and **never calls a real LLM provider**. A simulated
delay per reply (`--model-latency`) stands in for a real model's response time.

## Run it

Docker must be running. From the repository root:

```powershell
backend\.venv\Scripts\python tests/load/rehearsal.py --start-stack
```

`--start-stack` builds and starts the E2E stack (`tests/e2e/docker-compose.e2e.yml`, ports
18000 and 13001) and removes it afterwards, so don't run it at the same time as the E2E
suite. The defaults are 50 players for 5 minutes with a 4-second model reply. That takes
about 7 minutes, including the build.

Never point `--api` at a production stack: the script ends the live event and creates
players.

## What each simulated player does

1. Logs in. All players log in within the first 10 seconds (`--login-window`).
2. Enrolls, then polls the leaderboard and the briefing every 15 seconds, as those pages do.
3. On each tier: opens the tier, sends 2 to 5 prompts, waiting out the 10-second cooldown
   plus 1 to 6 seconds of thinking each time, then submits the flag and moves on.
   Tier 3 has guardrails, and one in five prompts there is an injection phrase, so blocked
   turns are part of the load.

## Checks (exit code 1 if any fails)

| Check | Default limit |
|---|---|
| No 5xx responses or dropped connections | none allowed |
| No 4xx responses, including cooldown `429`s | none allowed |
| Chat p95 | model latency + 1.5 s (`--chat-overhead`) |
| Login p95 | 2 s (`--login-p95`) |
| Other requests while everyone logs in (login window + 5 s), p95 | 2 s (`--burst-p95`) |
| Each other request type after that, p95 | 500 ms (`--read-p95`) |

Logins are judged separately on purpose. Checking a password with Argon2 is deliberately
slow CPU work. The check runs in a worker thread so it doesn't block other requests, but 50
logins within 10 seconds still use up the CPU for those seconds. The report prints a p95
for every 15-second window, so you can see the burst and how quickly the server recovers.
| Leaderboard lists every player, with the scores their solves earn | exact |

## Options

`--players`, `--minutes`, `--model-latency`, `--login-window`, `--seed` (simulated players
are deterministic for a given seed), `--api` (an already running test stack), and the limits
above. `python tests/load/rehearsal.py --help` lists them.

## What it does not cover

- The real providers and the fallback between them. They are covered by unit tests
  (`backend/tests/unit/test_fallback_provider.py`), and their speed depends on the provider.
- More than one backend process. The chat rate limiter is in memory, so it applies per
  process (backlog DEBT-01).
