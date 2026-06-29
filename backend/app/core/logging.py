"""Logging configuration.

We configure the standard library `logging` once at startup. In production we
emit single-line JSON (easy for log aggregators to parse); locally we can emit
human-readable lines. Application code just calls `logging.getLogger(__name__)`
and never needs to know how logs are formatted or shipped.
"""

import json
import logging
import sys
from datetime import datetime, timezone


class JsonFormatter(logging.Formatter):
    """Render a log record as a single JSON line."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        # Allow structured extras: logger.info("msg", extra={"context": {...}})
        if hasattr(record, "context"):
            payload["context"] = record.context
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO", json_output: bool = True) -> None:
    """Configure the root logger. Idempotent: safe to call once at startup."""
    root = logging.getLogger()
    root.setLevel(level.upper())

    # Clear pre-existing handlers (e.g. uvicorn's) so we own formatting.
    root.handlers.clear()

    handler = logging.StreamHandler(sys.stdout)
    if json_output:
        handler.setFormatter(JsonFormatter())
    else:
        handler.setFormatter(
            logging.Formatter("%(asctime)s %(levelname)-8s %(name)s | %(message)s")
        )
    root.addHandler(handler)

    # Align uvicorn's loggers with ours so output is consistent.
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        logging.getLogger(name).handlers = [handler]
        logging.getLogger(name).propagate = False
