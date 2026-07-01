# syntax=docker/dockerfile:1
# Backend image — Python 3.12 slim, runs as a non-root user.
FROM python:3.12-slim AS base

# Fail fast, no .pyc files, unbuffered stdout (so logs appear immediately).
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Install dependencies first (separate layer) so code changes don't bust the
# dependency cache.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code.
COPY app ./app

# Copy the migration tooling so the one-shot `migrate` service (same image) can run
# `alembic upgrade head`.
COPY alembic.ini ./alembic.ini
COPY alembic ./alembic

# Copy operational scripts (e.g. the idempotent admin bootstrap) so they can be run via
# `docker-compose run --rm backend python scripts/create_admin.py ...`.
COPY scripts ./scripts

# Run as a non-root user for security.
RUN useradd --create-home --uid 1000 appuser
USER appuser

EXPOSE 8000

# Container-level healthcheck mirrors the liveness endpoint.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://localhost:8000/healthz').status==200 else 1)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
