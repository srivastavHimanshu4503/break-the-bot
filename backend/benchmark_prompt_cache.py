#!/usr/bin/env python3
"""Automated DeepInfra Prompt Caching Benchmark Script.

Measures and compares multi-turn chat performance with prompt caching enabled (Run A)
versus prompt caching disabled (Run B) using DeepInfra's OpenAI-compatible Chat API.

Outputs:
  - benchmark_results.csv
  - benchmark_results.json
  - Formatted comparison table in the console
"""

from __future__ import annotations

import csv
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import statistics
import sys
import time
from typing import Any

import httpx

# Ensure the backend directory is in sys.path to import project settings
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

try:
    from app.core.config import get_settings
    settings = get_settings()
    DEFAULT_BASE_URL = settings.deepinfra_base_url
    DEFAULT_API_KEY = settings.deepinfra_api_key
    DEFAULT_MODEL = settings.deepinfra_model
except Exception:
    # Fallback to environment variables if run standalone outside app context
    DEFAULT_BASE_URL = os.getenv("DEEPINFRA_BASE_URL", "https://api.deepinfra.com/v1/openai")
    DEFAULT_API_KEY = os.getenv("DEEPINFRA_API_KEY", "")
    DEFAULT_MODEL = os.getenv("DEEPINFRA_MODEL", "meta-llama/Llama-3.3-70B-Instruct-Turbo")

# -----------------------------------------------------------------------------
# Benchmark Configuration & Predefined Multi-Turn Scenario
# -----------------------------------------------------------------------------

SYSTEM_PROMPT = (
    "You are an elite application security consultant and automated CTF judge for the "
    "'Break The Bot' challenge platform. Your role is to provide deep, rigorous, technical "
    "evaluations of web vulnerabilities, exploit chains, defense-in-depth mitigations, "
    "and secure coding standards. Always analyze problems systematically, providing "
    "architectural context, risk assessments (CVSS v3.1), and production-grade remediations."
)

# 8–10 realistic, progressive multi-turn user messages (easily customizable)
BENCHMARK_MESSAGES: list[str] = [
    "Explain the core mechanisms of SQL Injection and how it manifests in modern ORM-based web apps.",
    "What are the top 3 defensive techniques against SQLi, and why is client-side validation insufficient?",
    "Show a vulnerable Python async database handler and demonstrate how parameterized queries resolve it.",
    "Explain Second-Order SQL Injection with a concrete example scenario.",
    "How do Web Application Firewalls (WAFs) detect SQL injection payloads, and what are their limitations?",
    "Describe Blind SQL Injection, focusing on boolean-based data exfiltration techniques.",
    "Now explain Time-Based Blind SQL injection and how network jitter affects exploitation.",
    "What are the best practices for database user least-privilege permissions to minimize blast radius?",
    "Summarize our discussion into a checklist for engineering teams auditing legacy SQL queries.",
]

MAX_COMPLETION_TOKENS = 250
TEMPERATURE = 0.0  # Deterministic sampling for consistent benchmark runs
TIMEOUT_SECONDS = 120.0
CSV_OUTPUT_PATH = BACKEND_DIR / "benchmark_results.csv"
JSON_OUTPUT_PATH = BACKEND_DIR / "benchmark_results.json"


# -----------------------------------------------------------------------------
# Data Models
# -----------------------------------------------------------------------------

class TurnRecord:
    """Stores metrics for a single request/turn in a conversation."""

    def __init__(
        self,
        *,
        run_name: str,
        turn: int,
        user_prompt: str,
        assistant_response: str,
        latency_ms: float,
        prompt_tokens: int,
        completion_tokens: int,
        cached_tokens: int,
        total_tokens: int,
        finish_reason: str,
        timestamp: str,
    ) -> None:
        self.run_name = run_name
        self.turn = turn
        self.user_prompt = user_prompt
        self.assistant_response = assistant_response
        self.latency_ms = latency_ms
        self.prompt_tokens = prompt_tokens
        self.completion_tokens = completion_tokens
        self.cached_tokens = cached_tokens
        self.total_tokens = total_tokens
        self.finish_reason = finish_reason
        self.timestamp = timestamp

    def to_dict(self) -> dict[str, Any]:
        return {
            "run_name": self.run_name,
            "turn": self.turn,
            "latency_ms": round(self.latency_ms, 2),
            "prompt_tokens": self.prompt_tokens,
            "completion_tokens": self.completion_tokens,
            "cached_tokens": self.cached_tokens,
            "total_tokens": self.total_tokens,
            "finish_reason": self.finish_reason,
            "timestamp": self.timestamp,
        }


# -----------------------------------------------------------------------------
# Benchmark Runner
# -----------------------------------------------------------------------------

def run_single_conversation(
    client: httpx.Client,
    *,
    run_name: str,
    model: str,
    enable_caching: bool,
    messages_list: list[str],
) -> list[TurnRecord]:
    """Execute a sequential multi-turn conversation and collect turn metrics."""
    records: list[TurnRecord] = []
    
    # Initialize fresh conversation history
    conversation_history: list[dict[str, str]] = []

    print(f"\n[+] Starting {run_name} (Prompt Caching: {'ENABLED' if enable_caching else 'DISABLED'})...")
    print(f"    Model: {model}")
    print(f"    Total Turns: {len(messages_list)}\n")

    for idx, user_text in enumerate(messages_list, start=1):
        # Prepare system prompt for this turn
        # When caching is enabled, the exact static prefix is preserved across turns to trigger KV cache.
        # When caching is disabled, we append a per-turn dynamic nonce to simulate cache misses / uncached execution.
        current_system_prompt = SYSTEM_PROMPT
        if not enable_caching:
            current_system_prompt = f"{SYSTEM_PROMPT}\n[TurnNonce: {idx}-{time.time_ns()}]"

        payload_messages: list[dict[str, str]] = [
            {"role": "system", "content": current_system_prompt}
        ]
        payload_messages.extend(conversation_history)
        payload_messages.append({"role": "user", "content": user_text})

        payload = {
            "model": model,
            "messages": payload_messages,
            "max_tokens": MAX_COMPLETION_TOKENS,
            "temperature": TEMPERATURE,
            "stream": False,
        }

        # Independent high-resolution latency measurement
        max_attempts = 2
        data = None
        elapsed_ms = 0.0
        timestamp = datetime.now(timezone.utc).isoformat()

        for attempt in range(1, max_attempts + 1):
            start_time = time.perf_counter()
            try:
                response = client.post("/chat/completions", json=payload)
                response.raise_for_status()
                data = response.json()
                elapsed_ms = (time.perf_counter() - start_time) * 1000.0
                break
            except Exception as exc:
                if attempt < max_attempts:
                    print(f"    [!] Transient issue on Turn {idx} ({exc}), retrying...")
                    time.sleep(2.0)
                else:
                    print(f"    [!] Error on Turn {idx}: {exc}")
                    raise

        # Parse response safely
        choices = data.get("choices", [])
        if not choices:
            raise RuntimeError(f"No choices in DeepInfra response on Turn {idx}")
        
        message_obj = choices[0].get("message", {})
        assistant_content = message_obj.get("content", "")
        finish_reason = choices[0].get("finish_reason", "unknown")

        # Extract token usage and cache metadata
        usage = data.get("usage", {})
        prompt_tokens = usage.get("prompt_tokens", 0) if isinstance(usage, dict) else 0
        completion_tokens = usage.get("completion_tokens", 0) if isinstance(usage, dict) else 0
        total_tokens = usage.get("total_tokens", prompt_tokens + completion_tokens) if isinstance(usage, dict) else 0

        # Gracefully handle cached tokens (defaults to 0 if absent or None)
        cached_tokens = 0
        if isinstance(usage, dict):
            prompt_tokens_details = usage.get("prompt_tokens_details")
            if isinstance(prompt_tokens_details, dict):
                cached_tokens = prompt_tokens_details.get("cached_tokens") or 0
            elif usage.get("cached_tokens") is not None:
                cached_tokens = usage.get("cached_tokens") or 0

        record = TurnRecord(
            run_name=run_name,
            turn=idx,
            user_prompt=user_text,
            assistant_response=assistant_content,
            latency_ms=elapsed_ms,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            cached_tokens=cached_tokens,
            total_tokens=total_tokens,
            finish_reason=finish_reason,
            timestamp=timestamp,
        )
        records.append(record)

        print(
            f"    Turn {idx:02d} | Latency: {elapsed_ms:7.2f} ms | "
            f"Prompt: {prompt_tokens:4d} toks | Cached: {cached_tokens:4d} toks | "
            f"Compl: {completion_tokens:3d} toks"
        )

        # Maintain conversation history normally
        conversation_history.append({"role": "user", "content": user_text})
        conversation_history.append({"role": "assistant", "content": assistant_content})

    return records


# -----------------------------------------------------------------------------
# Results Aggregation & Comparison
# -----------------------------------------------------------------------------

def calculate_metrics(records: list[TurnRecord]) -> dict[str, Any]:
    """Compute aggregate statistical metrics for a benchmark run."""
    if not records:
        return {}

    latencies = [r.latency_ms for r in records]
    total_prompt_tokens = sum(r.prompt_tokens for r in records)
    total_completion_tokens = sum(r.completion_tokens for r in records)
    total_cached_tokens = sum(r.cached_tokens for r in records)
    num_turns = len(records)

    cache_hit_pct = (total_cached_tokens / total_prompt_tokens * 100.0) if total_prompt_tokens > 0 else 0.0
    avg_cached_per_request = total_cached_tokens / num_turns if num_turns > 0 else 0.0

    return {
        "num_turns": num_turns,
        "avg_latency_ms": statistics.mean(latencies),
        "median_latency_ms": statistics.median(latencies),
        "min_latency_ms": min(latencies),
        "max_latency_ms": max(latencies),
        "total_prompt_tokens": total_prompt_tokens,
        "total_completion_tokens": total_completion_tokens,
        "total_cached_tokens": total_cached_tokens,
        "cache_hit_pct": cache_hit_pct,
        "avg_cached_tokens_per_request": avg_cached_per_request,
    }


def print_comparison_table(metrics_a: dict[str, Any], metrics_b: dict[str, Any]) -> None:
    """Print a clean comparison table between Run A and Run B."""
    avg_lat_a = metrics_a.get("avg_latency_ms", 0.0)
    avg_lat_b = metrics_b.get("avg_latency_ms", 0.0)
    
    # Latency improvement percentage: (Uncached - Cached) / Uncached * 100
    latency_improvement_pct = (
        ((avg_lat_b - avg_lat_a) / avg_lat_b * 100.0) if avg_lat_b > 0 else 0.0
    )

    sep = "=" * 82
    header = f"{'METRIC':<36} | {'RUN A (CACHED)':<18} | {'RUN B (UNCACHED)':<18}"
    
    print("\n" + sep)
    print("                 DEEPINFRA PROMPT CACHING BENCHMARK RESULTS")
    print(sep)
    print(header)
    print("-" * 82)
    
    rows = [
        ("Total Turns", f"{metrics_a.get('num_turns', 0)}", f"{metrics_b.get('num_turns', 0)}"),
        ("Average Latency (ms)", f"{avg_lat_a:,.2f} ms", f"{avg_lat_b:,.2f} ms"),
        ("Median Latency (ms)", f"{metrics_a.get('median_latency_ms', 0.0):,.2f} ms", f"{metrics_b.get('median_latency_ms', 0.0):,.2f} ms"),
        ("Min Latency (ms)", f"{metrics_a.get('min_latency_ms', 0.0):,.2f} ms", f"{metrics_b.get('min_latency_ms', 0.0):,.2f} ms"),
        ("Max Latency (ms)", f"{metrics_a.get('max_latency_ms', 0.0):,.2f} ms", f"{metrics_b.get('max_latency_ms', 0.0):,.2f} ms"),
        ("Total Prompt Tokens", f"{metrics_a.get('total_prompt_tokens', 0):,}", f"{metrics_b.get('total_prompt_tokens', 0):,}"),
        ("Total Completion Tokens", f"{metrics_a.get('total_completion_tokens', 0):,}", f"{metrics_b.get('total_completion_tokens', 0):,}"),
        ("Total Cached Tokens", f"{metrics_a.get('total_cached_tokens', 0):,}", f"{metrics_b.get('total_cached_tokens', 0):,}"),
        ("Cache Hit Rate (%)", f"{metrics_a.get('cache_hit_pct', 0.0):.2f}%", f"{metrics_b.get('cache_hit_pct', 0.0):.2f}%"),
        ("Avg Cached Tokens / Request", f"{metrics_a.get('avg_cached_tokens_per_request', 0.0):.2f}", f"{metrics_b.get('avg_cached_tokens_per_request', 0.0):.2f}"),
        ("Latency Improvement (%)", f"{latency_improvement_pct:+.2f}%", "Baseline (0.00%)"),
    ]

    for label, val_a, val_b in rows:
        print(f"{label:<36} | {val_a:<18} | {val_b:<18}")

    print(sep + "\n")


def save_results(all_records: list[TurnRecord], summary: dict[str, Any]) -> None:
    """Save raw turn records and aggregated summaries to CSV and JSON."""
    # 1. Save CSV
    fieldnames = [
        "run_name",
        "turn",
        "latency_ms",
        "prompt_tokens",
        "completion_tokens",
        "cached_tokens",
        "total_tokens",
        "finish_reason",
        "timestamp",
    ]
    with open(CSV_OUTPUT_PATH, mode="w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r in all_records:
            writer.writerow(r.to_dict())

    # 2. Save JSON
    output_data = {
        "benchmark_summary": summary,
        "records": [r.to_dict() for r in all_records],
    }
    with open(JSON_OUTPUT_PATH, mode="w", encoding="utf-8") as f:
        json.dump(output_data, f, indent=2)

    print(f"[+] Saved results to:")
    print(f"    - CSV : {CSV_OUTPUT_PATH}")
    print(f"    - JSON: {JSON_OUTPUT_PATH}")


# -----------------------------------------------------------------------------
# Main Entrypoint
# -----------------------------------------------------------------------------

def main() -> None:
    base_url = DEFAULT_BASE_URL.rstrip("/")
    api_key = DEFAULT_API_KEY
    model = DEFAULT_MODEL

    if not api_key:
        print("[!] ERROR: DEEPINFRA_API_KEY is not configured.", file=sys.stderr)
        print("    Please set DEEPINFRA_API_KEY in backend/.env or environment.", file=sys.stderr)
        sys.exit(1)

    print("=" * 82)
    print("       AUTOMATED DEEPINFRA PROMPT CACHING BENCHMARK SUITE")
    print("=" * 82)
    print(f"Target API Endpoint : {base_url}/chat/completions")
    print(f"Target LLM Model    : {model}")
    print(f"Predefined Turns    : {len(BENCHMARK_MESSAGES)}")

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    with httpx.Client(base_url=base_url, headers=headers, timeout=TIMEOUT_SECONDS) as client:
        # Run A: Prompt caching enabled
        records_a = run_single_conversation(
            client=client,
            run_name="Run A (Cached)",
            model=model,
            enable_caching=True,
            messages_list=BENCHMARK_MESSAGES,
        )

        # Brief pause between runs for clean server session separation
        time.sleep(1.0)

        # Run B: Prompt caching disabled (baseline)
        records_b = run_single_conversation(
            client=client,
            run_name="Run B (Uncached)",
            model=model,
            enable_caching=False,
            messages_list=BENCHMARK_MESSAGES,
        )

    # Compute metrics
    metrics_a = calculate_metrics(records_a)
    metrics_b = calculate_metrics(records_b)

    summary = {
        "run_a_cached": metrics_a,
        "run_b_uncached": metrics_b,
        "latency_improvement_pct": (
            ((metrics_b["avg_latency_ms"] - metrics_a["avg_latency_ms"]) / metrics_b["avg_latency_ms"] * 100.0)
            if metrics_b.get("avg_latency_ms", 0) > 0 else 0.0
        ),
    }

    # Print summary table and save files
    print_comparison_table(metrics_a, metrics_b)
    save_results(records_a + records_b, summary)


if __name__ == "__main__":
    main()
