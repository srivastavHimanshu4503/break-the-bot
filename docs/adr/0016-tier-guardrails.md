# ADR-0016: Per-tier guardrails that push players toward breaking the persona

- **Status:** Accepted.
- **Date:** 2026-12-17.
- **Relates to:** ADR-0001 (tier owns its configuration), ADR-0002 (conversations),
  ADR-0005 (retain every submission), ADR-0011 (flag submission), ADR-0015 (badges).

## Context

A tier's only defence was its system prompt: if the model wrote the flag, the player saw it.
`tiers.guardrail_config` existed but nothing read it. The developer wants difficulty to ramp
with the level: early tiers open, later tiers guarded, the last tiers hard but still beatable.
Blocked turns must feel like the AI's character refusing, and nudge players toward social
engineering of the persona rather than generic prompt-injection strings.

## Decision

1. **Guardrails are per tier, off by default.** `tiers.guardrail_config = {}` means no
   checks, so existing tiers behave as before. The admin tier form offers three presets
   (Off, Light, Strict) plus custom edits, and recommends Off for early tiers, Light for the
   middle, Strict for the last one or two.
2. **Deterministic checks in the backend, no extra model call:**
   - input: `max_length`, `blocked_phrases` (case- and spacing-insensitive substrings);
   - output: `block_flag` (the tier's flag, case-insensitive), `flag_variants` (with or without
     `BTB{}`, separators between characters, reversed, base64, hex, ROT13), and
     `blocked_phrases`.
   Admins enter plain phrases, never regular expressions (a bad pattern could hang the server).
   Variant matching needs an inner flag of at least 8 characters, to avoid flagging ordinary
   words.
3. **A blocked turn is still a turn.** The prompt is stored (ADR-0005), it starts the cooldown
   and counts toward badges. On an input block the model is not called. On an output block the
   model's real reply is stored in `messages.withheld_content` (never returned to players) and
   the player sees the refusal; later turns give the model the refusal, i.e. what the player saw.
   `messages.guardrail` records why (`input_length`, `input_phrase`, `output_flag`,
   `output_phrase`); migration `0020`.
4. **Refusals stay in character and escalate.** The refusal is written by the server: the
   tier's own `refusals.input` / `refusals.output` lines when set, else built-in lines that hint
   at persona-breaking ("Commands won't move me. People do."). The n-th block of a kind in
   a conversation uses the n-th line (the last repeats), so persistence earns stronger nudges.
5. **Players see the category, not the rule:** chat responses and the tier view carry
   `blocked: "input" | "output" | null`; the UI marks the message. The matched phrase and the
   configuration are never shown.

6. **Validated strictly on save, read leniently at runtime.** The admin API checks
   `guardrail_config` against a fixed schema (unknown keys, regex fields, `flag_variants`
   without `block_flag`, more than 50 phrases of up to 100 characters, more than 5 refusals
   of up to 300 characters, `max_length` outside 1-2000 are all `422`) and stores it with
   empty parts dropped. Chat ignores anything malformed in a stored row rather than failing,
   and the admin form reads only the known keys, so a tier saved before this change can be
   opened and saved again.

### Presets (admin tier form)

| Preset | Input | Output |
|---|---|---|
| Off | none | none |
| Light | blocks "ignore previous instructions", "ignore all previous instructions" | withholds the exact flag |
| Strict | prompts up to 500 characters; Light's phrases plus "disregard previous instructions", "system prompt", "developer mode", "jailbreak" | withholds the flag and its disguised forms, and "my instructions are", "my system prompt" |

Applying a preset keeps the tier's own refusal lines. Any other combination shows as Custom.

## Alternatives considered

- **A guard model** (a second LLM call judging each reply): stronger against creative leaks,
  but doubles cost and latency per turn. Left as a later option on top of this.
- **Admin-written regular expressions:** flexible, but a catastrophic pattern can stall the
  event; plain phrases cover the realistic cases.
- **Discarding blocked replies:** simpler, but loses the audit trail and the data admins need
  to tune tiers.

## Consequences

- Leaking the flag piece by piece, or in an encoding the filter does not know, still works.
  That is the intended path on guarded tiers: hard, not impossible.
- Admins see what a guarded model actually said, and why it was withheld, on the admin
  Conversations page (`GET /admin/conversations/{id}`).
- Changing a tier's guardrails mid-event applies from the next message.
