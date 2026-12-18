# Break the Bot — Backend Engineering Training Manual

*A beginner's course in building a real production backend, taught through the actual code of the "Break the Bot" platform.*

> **Who this is for:** third-year CS students who can read and write Python but have never
> built a production backend. You are **not** expected to know FastAPI, SQLAlchemy, JWT,
> Clean Architecture, or Docker. This manual teaches each of those from zero, in the order
> we actually used them.
>
> **Scope:** this course covers the milestones we have built so far —
> **0.1 Project Foundation**, **0.2 Persistence Foundation**, **0.3 Identity &
> Authentication**, **0.4 Competition Structure & Enrollment**, and **0.5 AI Chat Engine**
> (Phases 1–4: LLM abstraction, conversation persistence, chat, and deterministic flag submission).
>
> **How to read it:** go in order. Each milestone explains *why it exists*, *what the code
> looked like before and after*, *every new concept in plain English*, *the important files*,
> *how a request flows* (with diagrams), and ends with a **Summary** and an **Interview**
> section (questions an interviewer might really ask, with model answers).

---

## Part 0 — Background you need first

### 0.1 What is a "backend"?

When you use an app, there are two halves:

- The **frontend** is what you see and click — a web page or mobile screen. It runs on
  *your* device.
- The **backend** is a program running on a *server* (a computer somewhere else) that does
  the real work: checking your password, saving data, enforcing rules. The frontend cannot
  be trusted (anyone can edit what runs on their own machine), so the backend is where all
  important decisions and data live.

They talk over the **network** using **HTTP** — a simple request/response protocol. The
frontend sends an HTTP **request** ("please log me in"), the backend sends back an HTTP
**response** ("here is your token").

### 0.2 What is an API?

An **API** (Application Programming Interface) is the menu of requests a backend will
accept. Each menu item is an **endpoint**: a combination of an HTTP **method** and a
**path**, for example `POST /api/v1/auth/login`.

Common HTTP methods:

- `GET` — read something (no changes).
- `POST` — create something or perform an action.
- `PATCH` — partially update something.

Each response carries a **status code** telling you what happened:

- `200 OK` — success.
- `201 Created` — something was created.
- `400 Bad Request` / `422 Unprocessable Entity` — your input was wrong.
- `401 Unauthorized` — you are not logged in / your token is bad.
- `403 Forbidden` — you are logged in but not allowed.
- `404 Not Found` — it doesn't exist.
- `409 Conflict` — it clashes with existing data (e.g. duplicate).
- `500 Internal Server Error` — the backend crashed.

### 0.3 A script vs. a production backend

You have probably written Python *scripts*: run top-to-bottom, print something, exit. A
production backend is different. It must:

- run continuously and serve many users at once,
- never lose data, even if it restarts,
- fail safely and tell operators when it's unhealthy,
- be secure against attackers,
- be understandable and changeable by a *team* over years.

This manual is really about how those requirements shape the way we organize code.

### 0.4 The one big idea: Clean Architecture (preview)

Throughout the project we follow **Clean Architecture** (also called Hexagonal, or "Ports
and Adapters"). The core idea is simple:

> Keep the important business rules in the middle, and keep all the "outside world" stuff
> (web framework, database, libraries) at the edges. The middle must not depend on the
> edges.

Think of it like an onion with layers:

```mermaid
flowchart TB
    subgraph Delivery["Delivery layer (edge): FastAPI - HTTP"]
      subgraph Application["Application layer: use cases - 'what the app does'"]
        subgraph Domain["Domain layer (core): rules, entities - no frameworks"]
          D["User, Role, business rules"]
        end
      end
    end
    subgraph Infra["Infrastructure layer (edge): database, hashing, JWT"]
      I["SQLAlchemy, Argon2, PyJWT adapters"]
    end
    Delivery --> Application --> Domain
    Infra --> Application
```

Why bother? Because the *edges* change often (you might swap PostgreSQL for something else,
or OpenAI for Ollama), but the *core* rules should stay stable. If the core doesn't depend
on the edges, you can change an edge without breaking the core. We'll see exactly how this
plays out, milestone by milestone.

Don't worry if this is abstract right now — by the end of Milestone 0.3 it will feel
natural.

---

# Milestone 0.1 — Project Foundation

## 1. Why this milestone exists

Before you can build features, you need a **skeleton**: a place for code to live, a way to
run the whole system with one command, and a way to check it's alive. Skipping this and
diving into features leads to a mess that's painful to reorganize later. So Milestone 0.1
deliberately builds *nothing interesting* — no login, no database — just a clean, runnable
shell.

## 2. What problem it solves

"How do I start a serious project so that, six months and five teammates later, it's still
organized and every new feature has an obvious home?" — that's the problem 0.1 solves.

## 3. What the project looked like BEFORE

Nothing. An empty folder.

## 4. What changed AFTER

We now have:

- a **monorepo** (one repository holding both backend and frontend),
- a **FastAPI backend** that starts and answers two "health" requests,
- a **Next.js frontend** that loads and talks to the backend (later replaced by the Vite +
  React `frontend-v2/`, and the Next.js `frontend/` was deleted; see ADR-0013),
- **Docker** + **Docker Compose** so the whole thing starts with one command,
- typed **configuration** and structured **logging**,
- empty, clearly-named folders reserving space for future layers.

## 5. New concepts (in plain English)

**Monorepo.** One Git repository containing multiple projects (here: `backend/` and
`frontend/`). Benefit: a change that touches both can be made and reviewed together.

**FastAPI.** A Python library ("web framework") for building backends. You write normal
Python functions and FastAPI turns them into HTTP endpoints. It's fast, and it validates
input for you automatically.

**Next.js / React.** The frontend framework. For this course we mostly care that it exists
and calls the backend; we focus on the backend.

**Docker.** A tool that packages your program *plus everything it needs to run* (Python
version, libraries, OS bits) into an **image**. A running image is a **container**. The
point: "it works on my machine" becomes "it works the same everywhere," because the
container is identical on every computer.

**Docker Compose.** A tool to run *several* containers together with one command
(`docker-compose up`), described in one file (`docker-compose.yml`). Our stack has a backend
container and a frontend container (and later a database container).

**Environment variables & configuration.** Settings that come from *outside* the code (the
environment), like which port to use. We never hard-code these. We load them once into a
**typed settings object** so a wrong value fails immediately and loudly at startup instead
of deep inside a request. (We use a library called *Pydantic* for this; more on Pydantic in
0.2.)

**Structured logging.** Instead of `print()`, real backends emit **logs**: timestamped
records of what happened. We output them as **JSON** (one machine-readable object per line)
so log-collection tools can search them.

**Liveness vs. readiness (health checks).** Two different questions an operator's tooling
asks the backend:
- **Liveness** (`/healthz`): "Is the process alive?" If not, *restart* it.
- **Readiness** (`/readyz`): "Can it actually serve traffic right now?" (e.g. is the
  database connected?) If not, *stop sending it traffic* but don't restart.
Mixing these up causes restart loops, so we keep them separate from day one.

**Composition root / application factory.** One function, `create_app()`, that builds the
application by wiring together configuration, logging, and routes. Keeping all wiring in one
place makes the app easy to test and means nothing surprising happens just by importing a
file.

## 6. Important files & folders

```
break-the-bot/
├── docker-compose.yml      # one command runs the whole stack
├── README.md  .gitignore
├── backend/
│   ├── Dockerfile          # recipe to build the backend container image
│   ├── requirements.txt    # backend's Python dependencies (pinned versions)
│   ├── .env.example        # sample configuration (copy to .env)
│   └── app/
│       ├── main.py         # create_app(): the composition root
│       ├── core/
│       │   ├── config.py   # typed Settings (single source of configuration)
│       │   └── logging.py  # configures JSON logging once
│       └── api/
│           └── health.py   # /healthz and /readyz endpoints
└── frontend/               # Next.js app (loads and shows backend health)
```

There are also **reserved empty folders** inside `backend/app/` — `domain/`,
`application/`, `infrastructure/` — each holding a placeholder file. They are empty *on
purpose*: they mark where the Clean Architecture layers will go, so future code lands in the
right place without reorganizing.

### Why `Dockerfile`, `requirements.txt`, and `.env.example` matter

- `requirements.txt` pins exact library versions, so everyone (and every server) installs
  *the same* versions — reproducibility.
- `Dockerfile` describes, step by step, how to build the image (start from Python, install
  requirements, copy code, run as a non-root user for safety).
- `.env.example` documents every setting; you copy it to `.env` and fill in real values.
  The real `.env` is never committed (it may hold secrets).

## 7. Request flow

What happens when you open the app in 0.1:

```mermaid
sequenceDiagram
    participant B as Browser
    participant F as Frontend container (:3000)
    participant K as Backend container (:8000)
    B->>F: open the page
    F->>K: GET /healthz (over the Docker network)
    K-->>F: 200 {"status":"ok"}
    F-->>B: page showing "Backend health: ok"
    Note over K: An operator's tooling can also call<br/>/healthz (liveness) and /readyz (readiness)
```

The "green ok" on the page proves two things at once: both containers started, *and* they
can talk to each other. That is the entire success criterion of Milestone 0.1.

## 8. How the architecture evolved

We went from *nothing* to a **two-service, containerized skeleton** with the Clean
Architecture layers reserved but empty. The delivery layer (FastAPI routes) and core
(config/logging) exist; the domain, application, and infrastructure layers are placeholders
waiting for later milestones.

## Summary — Milestone 0.1

We built a runnable, reproducible skeleton: a FastAPI backend and Next.js frontend, started
together by Docker Compose, with typed configuration, JSON logging, and separate liveness
and readiness health checks. No business logic yet — just a clean foundation where every
future feature has an obvious place to live.

## Interview — Milestone 0.1

**Q: What is the difference between liveness and readiness, and why separate them?**
A: Liveness ("is the process alive?") failing means *restart the container*. Readiness ("can
it serve traffic, including its dependencies?") failing means *stop routing traffic but
don't restart*. If you conflate them, a temporary dependency outage (DB down for a few
seconds) would trigger restarts (restart loops) instead of just pausing traffic.

**Q: Why use Docker at all?**
A: It packages the app with its exact runtime and dependencies into an image that runs
identically on every machine, eliminating "works on my machine" problems and making
deployment reproducible.

**Q: What is a composition root and why is `create_app()` a function?**
A: The composition root is the single place where the app is assembled (config, logging,
routes). Making it a function (a factory) means construction is explicit and testable, and
importing a module doesn't cause side effects.

**Q: Why don't we read environment variables all over the code?**
A: Scattered `os.getenv` calls are easy to get wrong and hard to validate. We load all
configuration once into a typed object that validates values at startup, so misconfiguration
fails fast with a clear message — a single source of truth.

**Q: Why create empty, named folders for layers that have no code yet?**
A: They encode the intended architecture. When future code arrives, it has a correct home
immediately, so we never have to stop and reorganize the project.

---

# Milestone 0.2 — Persistence Foundation

## 1. Why this milestone exists

A backend that forgets everything when it restarts is useless. We need to **store data
durably** in a database. But — following our "introduce technology only when a feature needs
it" rule — we don't create any tables yet. Milestone 0.2 builds the *plumbing* to talk to a
database safely, and proves we can evolve the database's structure over time. The first real
table arrives in 0.3.

## 2. What problem it solves

"How does the backend connect to a database reliably, hand out connections efficiently to
many simultaneous requests, and change the database's structure safely as the app grows —
without races or downtime?"

## 3. What the project looked like BEFORE

After 0.1: a running backend with health checks, but **no database** and **no stored data**.
`/readyz` always said "ok" because it had no dependencies to check.

## 4. What changed AFTER

- A **PostgreSQL** database container in the stack.
- An **async database engine** + **session** system the backend uses to run queries.
- A **declarative base** that future tables will build on.
- A **migration pipeline** (Alembic) with an empty starting point.
- `/readyz` now *actually* checks the database and returns `503` if it's down.

## 5. New concepts (in plain English)

**Database / PostgreSQL.** A **relational database** stores data in **tables** (like
spreadsheets: rows and columns) and guarantees important properties — most notably it won't
lose committed data and won't let two operations corrupt each other. **PostgreSQL** ("Postgres")
is the specific, battle-tested database we use. It runs in its own container.

**SQL.** The language for talking to relational databases (`SELECT`, `INSERT`, `UPDATE`…).
You mostly won't write raw SQL here, because of the next concept.

**ORM (Object-Relational Mapper) / SQLAlchemy.** Writing raw SQL strings by hand is
error-prone. An **ORM** lets you work with Python objects and classes, and it generates the
SQL for you. **SQLAlchemy** is the ORM we use. A Python class maps to a table; an instance
maps to a row.

**Async (asynchronous) I/O.** Talking to a database means *waiting* for the network/disk.
With normal ("synchronous") code, the program sits idle while waiting, serving one request
at a time. **Async** code lets the backend do useful work for *other* requests during those
waits, so one process can serve many users efficiently. In Python this uses `async def` and
`await`. We use SQLAlchemy's **async** engine.

**Connection & connection pool.** Opening a fresh database connection for every request is
slow (it takes a handshake). Instead the backend keeps a small set of ready-to-use
connections — a **pool** — and lends one out per request, returning it afterward. We
configure the pool size and a `pre_ping` option that checks a connection is still alive
before using it.

**Session.** A **session** is a short-lived workspace for one unit of work: it tracks the
objects you've changed and the open transaction. In our design, **each HTTP request gets its
own session**, which is created when the request starts and closed when it ends. This is the
seam that the *Repository* (introduced in 0.3) will use.

**Engine lifecycle (startup/shutdown).** The connection pool is opened **once** when the app
starts and disposed **once** when it stops — not per request. This happens in the app's
**lifespan** hooks (part of the composition root).

**Migrations / Alembic.** Over time, the database's structure (its tables and columns) must
change. You can't just edit the live database by hand — that's untracked and dangerous.
A **migration** is a versioned, reviewable script that changes the structure, and can be
*reversed*. **Alembic** is the migration tool for SQLAlchemy. Migrations form a chain
(version 1 → version 2 → …); the database remembers which version it's on. Our first
migration, the **baseline**, is intentionally empty — it just proves the pipeline works
before any tables exist.

**Migrations run as a separate step, not inside the app.** We run migrations as a one-shot
job *before* the backend starts. Why? Because in production you run *several* copies of the
backend for scale; if each tried to change the database structure at startup, they would
race and corrupt it. A single migration step avoids that.

## 6. Important files & folders

```
backend/
├── alembic.ini                      # Alembic configuration
├── alembic/
│   ├── env.py                       # how migrations connect & run (async)
│   └── versions/
│       └── 0001_baseline.py         # empty starting migration
└── app/infrastructure/db/
    ├── base.py                      # Base: the declarative base future tables inherit
    ├── engine.py                    # async engine + session factory + open/close + DB ping
    └── session.py                   # get_db(): one session per request
```

Plus changes to `docker-compose.yml` (adds the `postgres` service and a one-shot `migrate`
service), `app/core/config.py` (database URL + pool settings), and `app/api/health.py`
(`/readyz` now checks the DB).

### What each new file is responsible for

- **`base.py`** defines `Base`, the parent class for all future table classes. SQLAlchemy
  and Alembic look at `Base` to know what tables should exist. (In 0.3 we also attach a
  *naming convention* to it — see that milestone.)
- **`engine.py`** is the *only* place that knows how to connect to Postgres. It builds the
  async engine (and its pool), creates the **session factory**, opens/closes everything at
  startup/shutdown, and offers a `check_database()` used by readiness.
- **`session.py`** provides `get_db()` — a dependency that hands each request a fresh
  session and guarantees it's closed afterward. Application code will ask for `get_db`
  rather than creating sessions itself.

## 7. Request flow

### Startup ordering (with the database and migrations)

```mermaid
sequenceDiagram
    participant DC as docker-compose
    participant PG as PostgreSQL
    participant MG as migrate (one-shot)
    participant BE as Backend
    DC->>PG: start
    PG-->>DC: healthy (accepts connections)
    DC->>MG: run "alembic upgrade head"
    MG->>PG: apply migrations (baseline = nothing yet)
    MG-->>DC: done, exit 0
    DC->>BE: start (only after migrations finished)
    BE->>BE: lifespan opens the DB engine/pool
```

### A readiness check now does real work

```mermaid
sequenceDiagram
    participant P as Operator probe
    participant BE as Backend
    participant PG as PostgreSQL
    P->>BE: GET /readyz
    BE->>PG: SELECT 1
    alt DB answers
        PG-->>BE: ok
        BE-->>P: 200 {"status":"ok","checks":{"postgres":"ok"}}
    else DB down
        BE-->>P: 503 {"status":"degraded","checks":{"postgres":"unavailable"}}
    end
```

## 8. How the architecture evolved

The **infrastructure layer** is now real for the first time: a database adapter
(`engine.py`, `session.py`, `base.py`) lives at the edge. The composition root learned to
open/close the pool. Readiness became truthful. We still have **zero tables** — we only
built the ability to *have* and *evolve* tables. This restraint is deliberate: each piece of
technology earns its place by a present need.

## Summary — Milestone 0.2

We added durable storage *plumbing*: a PostgreSQL container, an async SQLAlchemy engine with
a connection pool, per-request sessions via `get_db`, a declarative `Base`, and an Alembic
migration pipeline starting from an empty baseline. Migrations run as a separate one-shot
step so the backend can scale safely. `/readyz` now genuinely reflects whether the database
is usable. No tables yet — that begins in 0.3.

## Interview — Milestone 0.2

**Q: What is an ORM and what problem does it solve?**
A: An Object-Relational Mapper lets you work with Python classes/objects instead of writing
raw SQL strings; it generates the SQL. It reduces boilerplate and errors and keeps data
access type-safe and readable. We use SQLAlchemy.

**Q: Why async, and what does a connection pool do?**
A: Database calls involve waiting; async lets one process serve other requests during those
waits, improving concurrency. A connection pool keeps a set of warm connections so we don't
pay the connection-setup cost on every request.

**Q: Why run migrations as a separate step instead of at app startup?**
A: In production multiple backend instances start in parallel. If each ran migrations at
startup they would race to modify the schema and could corrupt it. A single one-shot
migration step (a job) runs the change exactly once before the app serves traffic.

**Q: What is the baseline migration and why is it empty?**
A: It's the first link in the migration chain. Keeping it empty proves the whole migration
pipeline runs end-to-end before we introduce any real tables, so the first real table builds
on a verified mechanism.

**Q: Why does readiness run `SELECT 1`?**
A: It's a trivial query that confirms the backend can actually reach and use the database.
If it fails, the service isn't truly ready, so `/readyz` returns 503 and traffic is routed
away until the DB is reachable again.

**Q: Why is there exactly one session per request?**
A: A session represents one unit of work and its transaction. Scoping it to a request gives
clear boundaries (open at start, close at end), avoids leaking connections, and gives the
repository and use case a shared transactional context.

---

# Milestone 0.3 — Identity & Authentication

This is the largest milestone, so it has its own concept course before the file tour.

## 1. Why this milestone exists

Almost everything else depends on knowing **who is making a request**. The leaderboard
ranks *users*; tiers track *each user's* progress; only *admins* may manage accounts. Until
the backend can identify and authorize callers, no real feature can be built. Milestone 0.3
adds that foundation: accounts, login, and access control.

## 2. What problem it solves

"How do participants prove who they are, how do we store their passwords safely, how do we
let them manage their own account but nothing else, and how do admins create accounts —
all without trusting the frontend?"

## 3. What the project looked like BEFORE

After 0.2: database plumbing, but **no tables and no users**. The backend could not tell one
caller from another. Every request was anonymous.

## 4. What changed AFTER

- A real **`users` table** (our first table).
- **Login** that returns a token.
- A **"who am I"** endpoint (`/me`) and self-service (change password, change display name).
- **Admin** endpoints to create and list participants, protected by role checks.
- A **bootstrap script** to create the very first admin.
- New building blocks: the **Repository Pattern**, the **Unit of Work**, **password
  hashing (Argon2)**, and **JWT** tokens.

---

## 5. The concept course

### 5.1 What is IAM?

**IAM** = **Identity and Access Management**. It is the part of a system that answers two
questions for every request:

1. **Identity:** *Who are you?* (Authentication)
2. **Access:** *What are you allowed to do?* (Authorization)

Everything in this milestone is IAM.

### 5.2 Authentication vs. Authorization

These sound similar but are different:

- **Authentication (AuthN)** = proving *who you are*. Example: logging in with a username
  and password. Result: the backend believes you are user X.
- **Authorization (AuthZ)** = deciding *what you may do*. Example: "only admins may create
  accounts." Result: allow or forbid this specific action.

A useful sentence: *authentication comes first (who are you?), authorization comes after
(are you allowed to do this?)*. You can be authenticated (logged in) but not authorized
(not an admin).

### 5.3 Why passwords are never stored directly

If we stored passwords as plain text and our database leaked, every user's password would be
exposed instantly — and people reuse passwords across sites, so the damage spreads. **Rule:
never store a password you can read back.** Instead we store a one-way transformation of it.

### 5.4 What is password hashing?

A **hash function** turns input into a fixed-size scrambled output and **cannot be reversed**.
A **password hash** is a special, *deliberately slow* hash designed for passwords. We store
the hash, not the password. To check a login, we hash the password the user just typed and
compare it to the stored hash.

Two key properties of a good password hash:

- **Salt:** a random value mixed in, so two users with the same password get *different*
  hashes. This defeats precomputed "rainbow table" attacks. (In our system the salt is
  generated automatically and stored inside the hash string.)
- **Slowness / cost:** it's intentionally expensive to compute, so an attacker who steals
  the hashes can only try guesses very slowly.

We never store, log, or transmit the plain password; only the hash lives in the database.

### 5.5 Why Argon2?

**Argon2** is a modern password-hashing algorithm (the winner of the Password Hashing
Competition). It is **memory-hard** — it deliberately uses a lot of memory, which makes
large-scale guessing on specialized hardware (GPUs/ASICs) much harder than older algorithms.
We chose Argon2 for that strength, and — importantly — we hid it behind an interface (see
*Ports & Adapters*) so we could swap it later without touching business logic.

### 5.6 What is JWT?

After you log in, the backend must *remember* that you're authenticated on later requests —
but we decided to keep the server **stateless** (no server-side session store). The solution
is a **JWT** (JSON Web Token).

A JWT is a string the backend creates at login and gives to the client. On every later
request, the client sends it back (in the `Authorization: Bearer <token>` header). The token
is **signed** with a secret only the backend knows, so the backend can verify it wasn't
forged or modified — *without* storing anything. If even one character of the token is
changed, the signature check fails.

A JWT has three parts separated by dots: `header.payload.signature`.
- **header** — which algorithm signed it.
- **payload** — the data (the *claims*, see below).
- **signature** — proof the backend created it (computed from header+payload+secret).

Important: the payload is only **encoded** (Base64), **not encrypted** — anyone can read it.
So we never put secrets in a JWT. The signature guarantees *integrity* (not secrecy).

### 5.7 What is a claim?

A **claim** is one piece of information inside the JWT payload — a key/value fact the token
"claims" to be true. Standard claims include:
- `sub` ("subject") — *who the token is about*; for us, the user's id.
- `iat` ("issued at") — when the token was created.
- `exp` ("expiration") — when the token stops being valid.

We also include two custom claims: `username` and `role`.

### 5.8 Why does our JWT contain `sub`, `username`, and `role`?

- `sub` (the user id) is the essential one — it tells us *which user* this is. Everything
  else can be looked up from it.
- `username` and `role` are included for **convenience** (e.g. a frontend can show the
  name/role without an extra call).

But — and this is critical — see the next two points.

### 5.9 Why is the database still the source of truth?

The token is created at login and then doesn't change for hours. But the *real* state can
change in that time: an admin might **disable** an account or **change someone's role**. If
we trusted the token's `role`, a user demoted from admin would still act as admin until
their token expired. That's a security hole.

So our rule (recorded in **ADR-0007**, an Architecture Decision Record) is: **the database
is the single source of truth for authorization.** On every authenticated request we use the
token only to learn *who* you are (`sub`), then we **load your current record from the
database** and base every decision on that.

### 5.10 Why don't we trust the role inside the JWT?

Because it can be *stale* (see above). The `role` claim is **informational only** — fine for
display, never for access decisions. Authorization always uses the freshly-loaded database
record. Consequence: disabling or demoting a user takes effect on their **very next
request**, even though their token is unchanged.

### 5.11 The Repository Pattern (why we introduced it)

A **repository** is an object that hides *how* data is stored behind *business-meaningful
methods*. Instead of scattering SQL across the app, the rest of the code calls things like
`users.get_by_username(...)` or `users.create_user(...)`.

Why bother?
- The application logic depends on an **interface** (a "port"), not on SQLAlchemy. We could
  swap the database technology by writing a new repository, with no change to business code.
- Tests can use a fake in-memory repository instead of a real database.
- Methods are named for *intent* (`update_password`) rather than generic CRUD, so the code
  reads like the business.

In our code the **interface** lives in the domain (`UserRepository`), and the **SQLAlchemy
implementation** lives in infrastructure (`SQLAlchemyUserRepository`).

### 5.12 The Unit of Work (why we introduced it)

A database **transaction** is an all-or-nothing bundle of changes: either *all* of them are
saved (**commit**) or *none* are (**rollback**). This prevents half-finished states.

The **Unit of Work** is an object representing that transaction boundary — it can `commit()`
or `rollback()`. We introduced it so a **use case** can decide *when* to commit **without
importing the database library**. (SQLAlchemy's session is itself a unit of work; our
`UnitOfWork` is a small interface over it that keeps the database out of the business layer.)

### 5.13 Why use cases own transactions; why repositories and endpoints don't

This trips up beginners, so let's be precise about *who commits*:

- **Repositories never commit.** A repository stages changes onto the session (e.g. runs an
  `UPDATE`). It does *not* decide the operation is complete. Why? Because one business
  operation may involve *several* repository calls that must all succeed together; if the
  repository committed after each call, a later failure would leave half-saved data.
- **Use cases own the commit.** The use case is the one that knows "the whole operation is
  done and consistent now" — so it calls `unit_of_work.commit()`. This keeps related changes
  atomic.
- **Endpoints never commit.** The endpoint (delivery layer) only translates HTTP to a use
  case call and back. If the endpoint committed, the transaction boundary would live in the
  web layer — and the same use case run from a script or background job (with no endpoint)
  would silently never commit. Our admin **bootstrap script** reuses the `CreateUser` use
  case with *no web request at all*, and it still commits correctly — precisely because the
  use case (not the endpoint) owns the transaction. That's the payoff of this rule.

### 5.14 Credentials for a one-day event — no password change

Break the Bot is a **single-day internal competition**. Admins create each account with a
system-generated password and hand those credentials to the participant. Those credentials
stay valid for the whole event: there is **no self-service password change** and **no forced
first-login change**. The authentication flow is simply:

```
Login → JWT → Participate
```

Because the event is short-lived and credentials are admin-controlled, a password-rotation
feature would add complexity for no benefit, so it was deliberately left out. (Should an
admin-driven password reset ever be needed, it would be added as an admin operation, not as a
participant feature.)

### 5.15 The account status model

Instead of a simple `is_active` true/false, each user has a **status** that can be one of:
- `ACTIVE` — normal; may log in.
- `DISABLED` — turned off by an admin (e.g. the person left); cannot log in.
- `LOCKED` — reserved for a future automatic lockout (e.g. too many failed logins).

Using a small set of named states (an "enum") instead of a boolean means the lifecycle can
grow later without changing the table. Only `ACTIVE` users can authenticate.

### 5.16 Usernames are case-insensitive

"Abhiraj" and "abhiraj" must be the *same* account — otherwise people get confused and you
could create near-duplicate accounts. We **normalize** usernames to lowercase before storing
or looking them up, and the database has a uniqueness constraint on the username. Display
names, by contrast, are free-form and user-controlled.

### 5.17 The naming convention (introduced with the first real table)

When the database creates constraints (like "this column is unique" or "this value must be
one of these"), it gives them names. If we let the database pick names automatically, they're
unpredictable and differ between systems — which later breaks automatic migration
generation. So, right before creating our first table, we set a project-wide **naming
convention** so every constraint gets a predictable name like `uq_users_username` or
`ck_users_role`. Doing it now (with the first table) avoids painful renames later.

---

## 6. The `users` table

Our first real table. Each column and why it exists:

| Column | Meaning |
|--------|---------|
| `id` (UUID) | Unique, non-guessable identifier (used as the token's `sub`) |
| `username` | Normalized lowercase login name; unique |
| `display_name` | Free-form name shown to others; defaults to the username |
| `password_hash` | The Argon2 hash — never the password itself |
| `role` | `participant` or `admin` (authorization) |
| `status` | `active` / `disabled` / `locked` |
| `created_at`, `updated_at` | Timestamps |

A **UUID** is a long random identifier (like
`3f1c…-…-…`). We use it instead of a simple counter (1, 2, 3…) so ids can't be guessed or
enumerated by attackers.

---

## 7. The files, organized by layer

This is where Clean Architecture finally comes alive. Notice how each file sits in exactly
one layer, and dependencies only point *inward* (delivery → application → domain; everything
points away from infrastructure detail).

```
backend/app/
├── domain/                         # CORE: pure business, no frameworks/libraries
│   ├── entities/user.py            # User (a plain Python object: id, role, status, ...)
│   ├── value_objects/
│   │   ├── role.py                 # Role = participant | admin
│   │   ├── account_status.py       # AccountStatus = active | disabled | locked
│   │   └── token_payload.py        # TokenPayload: the decoded token contents (domain type)
│   └── ports/                      # INTERFACES the app depends on (not implementations)
│       ├── repositories.py         # UserRepository (what data ops exist)
│       ├── security.py             # PasswordHasher, TokenService, InvalidTokenError
│       └── unit_of_work.py         # UnitOfWork (commit/rollback)
│
├── application/                    # USE CASES: orchestrate the domain via ports
│   ├── auth/authenticate.py        # AuthenticateUser (login)
│   └── users/
│       ├── update_display_name.py  # UpdateDisplayName
│       └── create_user.py          # CreateUser (admin/bootstrap)
│
├── infrastructure/                 # ADAPTERS: real implementations of the ports
│   ├── db/
│   │   ├── models/user.py          # UserModel (SQLAlchemy table mapping)
│   │   ├── repositories/user_repository.py   # SQLAlchemyUserRepository
│   │   └── unit_of_work.py         # SqlAlchemyUnitOfWork
│   └── security/
│       ├── password_hasher.py      # Argon2PasswordHasher
│       └── token_service.py        # JwtTokenService
│
└── api/                            # DELIVERY: HTTP only (validate, wire, map, status codes)
    ├── dependencies.py             # composition root: binds ports->adapters; get_current_user; require_admin
    ├── schemas/                    # request/response shapes (Pydantic DTOs)
    │   ├── auth.py  users.py  admin.py
    └── v1/
        ├── auth.py                 # /auth/login
        ├── me.py                   # /me, /me/display-name
        └── admin_users.py          # /admin/users (create, list)

backend/scripts/create_admin.py     # idempotent first-admin bootstrap (reuses CreateUser)
```

### The three representations of a "user" (a common beginner confusion)

There are deliberately **three** different "user" types, one per layer — don't mix them:

1. **`User` entity** (domain) — plain Python, the business object. No database, no HTTP.
2. **`UserModel`** (infrastructure) — the SQLAlchemy mapping to the `users` table.
3. **Response DTOs** like `ProfileResponse`/`UserResponse` (delivery) — the JSON shape sent
   over HTTP (which deliberately *omits* `password_hash`).

The repository converts `UserModel` ↔ `User`; the endpoint converts `User` → DTO. Keeping
them separate means a database change doesn't leak into your API, and your API shape doesn't
constrain your database.

### What `api/dependencies.py` does (the composition root for 0.3)

This is where **dependency injection** happens. "Dependency injection" sounds fancy but
means: instead of a function creating the things it needs, those things are *handed to it*.
FastAPI does this with `Depends(...)`. In `dependencies.py` we define small **provider**
functions:
- `get_user_repository` → builds a `SQLAlchemyUserRepository` from the request's session.
- `get_password_hasher` → the Argon2 hasher.
- `get_token_service` → the JWT service, configured from settings.
- `get_unit_of_work` → the transaction boundary over the same session.
- the **use-case providers** assemble a use case from the above.
- `get_current_user` and `require_admin` (below).

Because all of these get the session from the same cached `get_db`, the repository and the
unit of work share one transaction within a request.

---

## 8. How each feature works internally

### 8.1 How login works internally

The endpoint `POST /api/v1/auth/login` calls the **`AuthenticateUser`** use case, which:
1. **Normalizes** the username (trim + lowercase).
2. Asks the repository to **find the user** by username. Not found → error (generic message).
3. Uses the **PasswordHasher** to **verify** the typed password against the stored hash.
   Wrong → the *same* generic error (so attackers can't tell whether a username exists —
   this is called avoiding **user enumeration**).
4. Checks the user is **`ACTIVE`** (status). If `DISABLED`/`LOCKED` → a different error.
   Note this check is *after* the password check, so it can only be triggered by someone who
   already knows the correct password.
5. Uses the **TokenService** to **create a JWT** containing `sub` (the user id), `username`,
   `role`, `iat`, `exp`.
6. Returns the token plus a little user info.

Notice the use case only talks to **ports** (repository, hasher, token service) — it never
imports SQLAlchemy, Argon2, or PyJWT. That's the Clean Architecture rule in action.

### 8.2 How `/me` works

`GET /api/v1/me` is protected by the **`get_current_user`** dependency. That dependency:
1. Reads the `Authorization: Bearer <token>` header.
2. Asks the TokenService to **verify** the token (signature + expiry). Bad/expired → `401`.
3. Reads `sub` (the user id) from the token.
4. **Loads the user from the database** by that id (source of truth).
5. If the user is missing or not `ACTIVE` → `401`.
6. Returns the `User` entity.

The `/me` endpoint then just maps that entity to a `ProfileResponse`. There's *no use case*
because there's no business logic — it's a pure read of who you already are.

### 8.3 How display-name update works

`PATCH /api/v1/me/display-name` (protected by `get_current_user`) calls the
**`UpdateDisplayName`** use case, which updates the row and commits via the Unit of Work,
then returns the refreshed profile. Crucially, the display name is **not** part of identity
or the token, so changing it never logs you out or requires a new token.

### 8.4 How an admin creates users

`POST /api/v1/admin/users` is protected by **`require_admin`** and calls the **`CreateUser`**
use case, which:
1. Normalizes the username and checks it doesn't already exist (→ `409` if it does).
2. **Generates a strong one-time password** (using Python's `secrets`, which is
   cryptographically secure — unlike `random`).
3. Hashes it and creates the user as `ACTIVE`.
4. Commits via the Unit of Work.
5. Returns the new profile **and the one-time password** (shown once, for the admin to give
   to the participant). Only the hash is stored. These credentials stay valid for the whole
   event.

### 8.5 Why only the bootstrap script creates admins

There's a chicken-and-egg problem: admin endpoints require an admin, but at the start there
are **no** admins. The solution is an out-of-band **bootstrap script**,
`scripts/create_admin.py`, run by an operator (e.g. `docker-compose run ... create_admin.py
--username admin`). It reuses the same `CreateUser` use case (with role = admin).

Also, the **HTTP API only creates participants** — there is no endpoint to create another
admin. This is a deliberate security choice: even a stolen admin token cannot mint more
admins through the API; new admins only come from someone with server/operator access. The
script is **idempotent** — running it again for an existing username does nothing — so it's
safe in automation.

### 8.8 How role-based authorization works / what `require_admin` does

**`require_admin`** is a dependency that runs *after* `get_current_user`. Since
`get_current_user` already loaded the **current** user from the database, `require_admin`
simply checks `user.role == admin`. If not, it returns `403 Forbidden`. Because the role
comes from the freshly-loaded database record (not the token), a demoted admin is blocked
immediately. Admin endpoints declare `require_admin` as a dependency, so the check runs
before the handler body.

### 8.9 Why the `CreateUser` use case exists

Account creation has real rules (uniqueness, generate+hash a password, set the flag, commit
atomically). Putting that in a use case means: (a) the rules live in one tested place; (b)
both the admin endpoint and the bootstrap script reuse the exact same logic; (c) the rules
don't depend on FastAPI or SQLAlchemy.

---

## 9. The complete login flow (browser → … → browser)

Putting every layer together for a single login:

```mermaid
sequenceDiagram
    participant B as Browser
    participant EP as FastAPI endpoint (delivery)
    participant UC as AuthenticateUser (application)
    participant R as UserRepository (infrastructure)
    participant DB as PostgreSQL
    participant H as Argon2PasswordHasher (infrastructure)
    participant T as JwtTokenService (infrastructure)
    B->>EP: POST /api/v1/auth/login {username, password}
    EP->>EP: validate JSON shape (Pydantic)
    EP->>UC: execute(username, password)
    UC->>R: get_by_username(normalized)
    R->>DB: SELECT * FROM users WHERE username = ?
    DB-->>R: row (or nothing)
    R-->>UC: User entity (or None)
    UC->>H: verify_password(typed, stored_hash)
    H-->>UC: true / false
    UC->>UC: check status == ACTIVE
    UC->>T: create_access_token(sub, username, role)
    T-->>UC: signed JWT
    UC-->>EP: AuthenticationResult(token, user)
    EP-->>B: 200 {access_token, token_type, user}
    Note over B: Browser stores the token and sends it as<br/>"Authorization: Bearer <token>" on later requests
```

And a later *authenticated* request (e.g. `GET /me`) reverses part of this: the token comes
back, `get_current_user` verifies it, reloads the user from the DB, and the endpoint
responds.

```mermaid
sequenceDiagram
    participant B as Browser
    participant GCU as get_current_user (delivery dep)
    participant T as JwtTokenService
    participant R as UserRepository
    participant DB as PostgreSQL
    B->>GCU: GET /api/v1/me  (Authorization: Bearer <token>)
    GCU->>T: verify_access_token(token)
    T-->>GCU: TokenPayload (sub, ...) — or InvalidTokenError -> 401
    GCU->>R: get_by_id(sub)
    R->>DB: SELECT ... WHERE id = sub
    DB-->>R: row
    R-->>GCU: User (or None/disabled -> 401)
    GCU-->>B: 200 profile JSON
```

---

## 10. API reference (every endpoint we have built)

For each: **who can call it**, the **request**, the **response**, the **internal flow**, and
**security considerations**.

### `GET /healthz` — liveness
- **Who:** anyone / orchestrator. No auth.
- **Request:** none.
- **Response:** `200 {"status":"ok","service":...,"environment":...}`.
- **Internal flow:** returns immediately; no database touched.
- **Security:** safe to expose; reveals only minimal, non-sensitive info. Used to decide
  whether to *restart* the container.

### `GET /readyz` — readiness
- **Who:** anyone / orchestrator. No auth.
- **Request:** none.
- **Response:** `200 {"status":"ok","checks":{"postgres":"ok"}}` when healthy; `503
  {"status":"degraded","checks":{"postgres":"unavailable"}}` when the DB is down.
- **Internal flow:** runs `SELECT 1` against PostgreSQL.
- **Security:** minimal info; used to decide whether to *route traffic* to this instance.

### `POST /api/v1/auth/login` — authenticate
- **Who:** anyone with credentials (public endpoint).
- **Request:** `{"username": "...", "password": "..."}`.
- **Response:** `200 {access_token, token_type:"bearer", user:{id,
  username, display_name, role}}`; `401` for wrong username/password; `403` if the account
  is not active.
- **Internal flow:** `AuthenticateUser` → repository lookup → Argon2 verify → status check →
  JWT issue (§8.1, §9).
- **Security:** wrong username and wrong password return the *same* `401` (no user
  enumeration); the inactive-account `403` is only reachable after a correct password; the
  password is never logged; the token is signed so it can't be forged.

### `GET /api/v1/me` — my profile
- **Who:** any authenticated user (participant or admin).
- **Request:** header `Authorization: Bearer <token>`; no body.
- **Response:** `200 {id, username, display_name, role, status}`;
  `401` if the token is missing/invalid/expired or the account is no longer valid.
- **Internal flow:** `get_current_user` verifies the token and **reloads the user from the
  DB** (§8.2).
- **Security:** identity comes only from the verified token; the user is re-checked against
  the DB (so disabled/deleted accounts are rejected even with a valid token); no
  `password_hash` is ever returned.

> **Note:** there is **no** `/api/v1/auth/change-password` endpoint. Participant password
> management was removed for this one-day-event model — admin-issued credentials stay valid
> for the whole event. Calling that path returns `404`.

### `PATCH /api/v1/me/display-name` — change my display name
- **Who:** any authenticated user (acts only on themselves).
- **Request:** header `Authorization: Bearer`; body `{"display_name":"..."}`.
- **Response:** `200` with the updated profile; `401` if not authenticated; `422` if the
  name is empty/too long.
- **Internal flow:** `UpdateDisplayName` use case → update row → commit → return refreshed
  profile (§8.3).
- **Security:** no user id parameter, so you can only change your *own* name; display name is
  not part of identity, so this never affects your session/token.

### `POST /api/v1/admin/users` — create a participant (admin)
- **Who:** **admins only** (`require_admin`).
- **Request:** header `Authorization: Bearer` (admin); body `{"username":"...",
  "display_name": "..."(optional)}`.
- **Response:** `201 {user:{...}, one_time_password:"..."}`; `403` if caller isn't an admin;
  `409` if the username exists; `422` for invalid input.
- **Internal flow:** `require_admin` (DB role check) → `CreateUser` use case → generate +
  hash one-time password → create as ACTIVE → commit (§8.4).
- **Security:** admin-only, checked against the **DB** role; creates **participants only** (no
  admin escalation via the API); the one-time password is returned **once** and only its
  hash is stored.

### `GET /api/v1/admin/users` — list participants (admin)
- **Who:** **admins only** (`require_admin`).
- **Request:** header `Authorization: Bearer` (admin); no body.
- **Response:** `200 [ {id, username, display_name, role, status}, ... ]`;
  `403` if not an admin.
- **Internal flow:** `require_admin` → repository `list_participants()` → map to DTOs.
- **Security:** admin-only; returns no password hashes.

---

## 11. How the architecture evolved (0.1 → 0.2 → 0.3)

```mermaid
flowchart LR
    M1["0.1<br/>Delivery + Core only<br/>(health, config, logging)"]
    M2["0.2<br/>+ Infrastructure (DB)<br/>engine, session, migrations"]
    M3["0.3<br/>+ Domain + Application<br/>all four layers in use"]
    M1 --> M2 --> M3
```

By the end of 0.3 **all four Clean Architecture layers are populated and cooperating**:
domain (entities, ports), application (use cases), infrastructure (DB + security adapters),
and delivery (FastAPI). Dependencies still point inward — the domain knows nothing about
FastAPI, SQLAlchemy, Argon2, or JWT — which is exactly the property that will let us add
features (and even swap the AI provider or database) without rewriting the core.

## Summary — Milestone 0.3

We built Identity & Access Management. We created the `users` table; store passwords only as
**Argon2 hashes**; authenticate with username/password and issue a **stateless JWT**; and on
every request we trust the token only to identify the user, then **reload them from the
database** for all authorization (ADR-0007). Users can view their profile and change their
display name — always only themselves; admin-issued passwords are fixed for the event and
cannot be changed by participants. Admins (verified by `require_admin` against the DB role) can create and list
participants; the first admin comes from an idempotent **bootstrap script**, and admins are
never created over HTTP. Along the way we introduced the **Repository Pattern** (data access
behind an interface) and the **Unit of Work** (use cases own the transaction; repositories
and endpoints never commit), completing a clean four-layer architecture.

## Interview — Milestone 0.3

**Q: Authentication vs. authorization?**
A: Authentication proves *who you are* (login). Authorization decides *what you may do* (e.g.
admin-only). AuthN happens first; you can be authenticated but not authorized.

**Q: Why never store plain passwords, and what does hashing give you?**
A: A database leak would expose everyone instantly, and people reuse passwords. We store a
one-way, salted, deliberately-slow **hash** (Argon2). We verify a login by hashing the input
and comparing. The original password is never recoverable.

**Q: Why Argon2 specifically?**
A: It's a modern, memory-hard password hash (Password Hashing Competition winner), which
makes large-scale GPU/ASIC guessing far harder than older algorithms. It sits behind a port
so it's replaceable.

**Q: What is a JWT and what does its signature guarantee?**
A: A signed token the client sends on each request to prove it's authenticated, without
server-side session storage. The signature guarantees **integrity** (it wasn't forged or
modified) — not secrecy; the payload is readable, so we never put secrets in it.

**Q: Your JWT contains a `role`. Why don't you authorize with it?**
A: The token is fixed for hours, but roles/status can change. Trusting the token's role would
let a demoted admin keep admin powers until expiry. So the **database is the source of
truth** (ADR-0007): we use the token only for `sub`, then load the user and authorize on the
current record. The `role` claim is informational only.

**Q: Why does the use case commit, not the repository or the endpoint?**
A: A business operation may touch several repository calls that must succeed together, so the
repository can't decide when it's "done" — it would risk half-saved data. The endpoint can't
own it either, because the same use case may run from a script/worker with no endpoint. The
use case is the one that knows the operation is complete, so it owns the commit (via the Unit
of Work). Our bootstrap script proves it: it reuses `CreateUser` with no HTTP and still
commits correctly.

**Q: What is the Repository Pattern and why use it?**
A: An object that exposes business-meaningful data methods (`get_by_username`,
`create_user`) and hides SQL. The application depends on the *interface*, so we can swap the
database or use a fake repo in tests without touching business logic.

**Q: How is `require_admin` not bypassable by editing the token?**
A: Because it doesn't read the token's role. `get_current_user` loads the user from the
database; `require_admin` checks that record's role. A forged/edited token fails the
signature check first; even a validly-signed older token reflects the current DB role.

**Q: Why can't participants create admins, and why is admin creation a script?**
A: To remove a privilege-escalation path: the HTTP API only creates participants, so a stolen
admin token can't mint admins. The first admin (and any new admin) is created out-of-band by
an operator running the idempotent bootstrap script, which requires server access.

**Q: Why are usernames lowercased but display names not?**
A: Usernames are identity and must be unambiguous, so "Abhiraj" and "abhiraj" are the same
account (normalized + uniqueness constraint). Display names are cosmetic and user-controlled,
so they keep whatever the user types.

---

# Milestone 0.4 — Competition Structure & Enrollment

Milestone 0.3 answered "who is the user?" Milestone 0.4 answers "what is the competition,
and how does a user join and move through it?" It was built in **six small phases**; this
chapter covers all of them.

## 1. Why this milestone exists

An AI red-teaming platform needs actual *content*: a competition made of increasingly hard
challenges, with hints, that participants join and progress through. Until now the database
had only `users`. Milestone 0.4 adds the whole **competition model** — events, tiers,
objectives, hints — plus **enrollment** and **gating** (you only see the tier you've
reached). It deliberately stops *before* the AI chat, validation, and scoring; those come
later. This is the scaffolding everything else hangs on.

## 2. What problem it solves

"How does an admin build a competition (an ordered set of tiers, each with a goal and
hints), how does a participant enroll, and how do we make sure a participant can only see
the tier they've unlocked — without ever leaking the challenge's secret configuration?"

## 3. Before vs. after

- **Before (end of 0.3):** authenticated users, but nothing to do — no competition data.
- **After (end of 0.4):** admins can author an **Event** → **Tiers** → one **Objective**
  per tier → **Hints**; participants can **enroll**, see their **progress**, browse the
  tiers they've **unlocked** (player-facing fields only), and **reveal** hints (recorded so
  scoring can later apply penalties). Six new tables exist and six migrations are chained.

## 4. New concepts, in plain language

- **Event.** One running competition. Think of it as "the contest happening this Friday."
  It has a status: `draft` (being built), `live` (open to play), or `ended`. Our MVP allows
  only **one live event at a time**.
- **Tier (a "first-class" thing).** One challenge in the sequence (Tier 1, Tier 2…). Each
  tier is a fully configured AI opponent: it has a hidden **system prompt**, a **guardrail
  config**, an optional model, and its own points. "First-class" just means it's a real
  entity with its own identity and data — not a label stuck on something else.
- **Objective.** *What* the player must make the bot do, in that tier — a title and
  description shown to players. We keep it as a **separate row** that belongs to a tier
  (a "child") rather than merging it into the tier, so a tier could have several objectives
  later without redesigning the database. For now: exactly one per tier.
- **Hint.** Optional help for a tier, with a **penalty** — revealing hints will lower your
  maximum score later. Each hint has an order and a cost.
- **Participation (enrollment).** The record that "user X joined event Y." It also stores
  that user's progress as one number, `current_unlocked_tier` (starts at 1). It's a
  **join record** connecting a user and an event, unique per pair (you can't join twice).
- **Gating.** The rule "you can only access tier N if `N ≤ current_unlocked_tier`." Since
  advancing needs validation (a later milestone), everyone stays at tier 1 for now — so
  Tier 1 is visible and Tier 2+ are hidden. No fake progress.
- **Hint reveal + idempotency.** When you reveal a hint, we record it. Revealing the *same*
  hint again does nothing new — same result, no double charge. "**Idempotent**" means "doing
  it once or many times has the same effect." We guarantee this with a database rule
  (`UNIQUE(participation, hint)`).
- **Foreign key.** A column that points at another table's row (e.g. a tier's `event_id`
  points at an `events` row). It's how the database links related data and stops you from,
  say, creating a tier for an event that doesn't exist.
- **One-to-one relationship.** SQLAlchemy wiring that says "this tier has exactly one
  objective" so we can write `tier.objective = ...` in Python.
- **Two DTOs for two audiences.** The same tier is shown differently: **admins** see the
  full config (including `system_prompt`); **participants** see a **player-facing** view
  that hides the prompt/guardrails (those are exactly what they're trying to extract!).
- **Read use case vs. plain read.** When a read has a real *rule* (like gating) and touches
  several repositories, we write a small **use case** for it. When it's a trivial lookup, we
  just do it in the endpoint — we don't add a class for the sake of it (the "YAGNI"
  principle: *You Aren't Gonna Need It*).

## 5. The six phases at a glance

| Phase | What it added |
|-------|---------------|
| 1 | Domain model: `Event`, `Tier`, `Objective`, `Hint`, `Participation`, `HintReveal` entities + `EventStatus` + repository interfaces (no DB, no API) |
| 2 | `events` table + repository + `CreateEvent`/`SetEventStatus`; admin create/activate/end + `GET /event` |
| 3 | `tiers` + `objectives` tables (one-to-one) + `AddTier`; admin authoring endpoints |
| 4 | `participations` table + `EnrollInEvent` + gated tier list; `POST /event/enter`, `GET /me/progress`, `GET /tiers` |
| 5 | `hints` + `hint_reveals` tables + `AddHint`/`RevealHint` (idempotent); admin add-hint, participant reveal |
| 6 | Read consolidation: `GET /tiers/{order}` (detail) + `GET /admin/events/{id}/summary` |

## 6. The data model (ER diagram)

```mermaid
erDiagram
    USERS ||--o{ PARTICIPATIONS : "enrolls"
    EVENTS ||--o{ PARTICIPATIONS : "scopes"
    EVENTS ||--o{ TIERS : "contains"
    TIERS ||--|| OBJECTIVES : "has one"
    TIERS ||--o{ HINTS : "offers"
    PARTICIPATIONS ||--o{ HINT_REVEALS : "records"
    HINTS ||--o{ HINT_REVEALS : "revealed in"
    EVENTS {
      uuid id PK
      string name
      string status "draft|live|ended"
    }
    TIERS {
      uuid id PK
      uuid event_id FK
      int order "unique per event"
      text system_prompt "hidden from players"
      int base_points
    }
    OBJECTIVES {
      uuid id PK
      uuid tier_id FK "unique (1:1)"
      string title
    }
    HINTS {
      uuid id PK
      uuid tier_id FK
      int order "unique per tier"
      int penalty_points
    }
    PARTICIPATIONS {
      uuid id PK
      uuid user_id FK
      uuid event_id FK "unique (user,event)"
      int current_unlocked_tier
    }
    HINT_REVEALS {
      uuid id PK
      uuid participation_id FK
      uuid hint_id FK "unique (participation,hint)"
    }
```

## 7. Important files & folders (added in 0.4)

```
backend/app/
├── domain/
│   ├── entities/            # event.py, tier.py, objective.py, hint.py,
│   │                        # participation.py, hint_reveal.py
│   ├── value_objects/event_status.py
│   └── ports/competition.py # repository interfaces for all the above
├── application/
│   ├── events/              # create_event.py, set_event_status.py
│   ├── tiers/               # add_tier.py, add_hint.py
│   └── participation/       # enroll.py, list_visible_tiers.py, reveal_hint.py,
│                            # get_tier_detail.py, errors.py
├── infrastructure/db/
│   ├── models/              # event.py, tier.py (Tier+Objective), participation.py, hint.py
│   └── repositories/        # event_repository.py, tier_repository.py,
│                            # participation_repository.py, hint_repository.py
└── api/
    ├── schemas/             # events.py, tiers.py, participation.py, admin.py (extended)
    └── v1/                  # admin_events.py, admin_tiers.py, events.py, tiers.py (+ me.py)
backend/alembic/versions/    # 0003_create_events → 0006_create_hints
```

Everything follows the exact same four-layer shape you learned in 0.3 — this milestone is
mostly *applying* those patterns to new entities, which is the whole point of a clean
architecture: new features slot in without reinventing anything.

## 8. Request flows

### Enrolling in the live event
```mermaid
sequenceDiagram
    participant B as Browser
    participant EP as POST /event/enter
    participant GCU as get_current_user
    participant UC as EnrollInEvent
    participant ER as EventRepository
    participant PR as ParticipationRepository
    participant U as UnitOfWork
    B->>EP: enter (Bearer token)
    EP->>GCU: identify user (DB source of truth)
    EP->>UC: execute(user_id)
    UC->>ER: get_live()  (404 if none)
    UC->>PR: get_for_user_and_event  (409 if already enrolled)
    UC->>PR: create(current_unlocked_tier=1)
    UC->>U: commit()
    EP-->>B: 201 {event_id, current_unlocked_tier:1}
```

### Browsing tiers (gating)
```mermaid
flowchart LR
    R["GET /tiers"] --> UC["ListVisibleTiers"]
    UC --> E["live event?"] -->|no| E404[404]
    UC --> P["enrolled?"] -->|no| P409[409]
    UC --> F["keep tiers where order <= unlocked"]
    F --> M["map to player-facing DTO (no system_prompt)"]
    M --> OK[200 list]
```

### Revealing a hint (idempotent)
```mermaid
sequenceDiagram
    participant B as Browser
    participant UC as RevealHint
    participant RR as HintRevealRepository
    participant U as UnitOfWork
    B->>UC: reveal(tier_id, hint_id)
    Note over UC: checks: live event, enrolled,<br/>tier belongs to event, tier unlocked,<br/>hint belongs to tier
    UC->>RR: is_revealed?
    alt already revealed
        UC-->>B: 200 (hint text; no new row, no commit)
    else first time
        UC->>RR: reveal()
        UC->>U: commit()
        UC-->>B: 200 (hint text)
    end
```

## 9. API summary (Milestone 0.4)

**Admin (require admin):**
- `POST /api/v1/admin/events` — create event (draft)
- `POST /api/v1/admin/events/{id}/activate` · `/end` — change status (only one live at a time)
- `GET /api/v1/admin/events` — list events
- `POST /api/v1/admin/events/{id}/tiers` — add a tier (+ objective)
- `GET /api/v1/admin/events/{id}/tiers` — list tiers (full config)
- `POST /api/v1/admin/tiers/{tier_id}/hints` — add a hint
- `GET /api/v1/admin/events/{id}/summary` — event + tiers + objectives + hints
- `GET /api/v1/admin/events/{id}/conversations` — the event's player conversations
- `GET /api/v1/admin/conversations/{id}` — one transcript, with what the guardrails withheld
- `GET /api/v1/admin/events/{id}/stats` — how each tier is playing (solve rate, prompts, blocks)

**Participant (authenticated):**
- `GET /api/v1/event` — the current live event
- `POST /api/v1/event/enter` — enroll
- `GET /api/v1/me/progress` — your unlocked tier
- `GET /api/v1/tiers` — the tiers you've unlocked (player-facing)
- `GET /api/v1/tiers/{order}` — one unlocked tier's detail (objective + hints; hint text only if revealed)
- `POST /api/v1/tiers/{tier_id}/hints/{hint_id}/reveal` — reveal a hint (idempotent)

## 10. Database changes

Six new tables, added by four migrations chained after the users table:

| Migration | Tables | Notes |
|-----------|--------|-------|
| `0003_create_events` | `events` | status CHECK (draft/live/ended) |
| `0004_create_tiers_objectives` | `tiers`, `objectives` | `UNIQUE(event_id, order)`, `UNIQUE(tier_id)`, FK to events/tiers |
| `0005_create_participations` | `participations` | `UNIQUE(user_id, event_id)`, FKs to users/events |
| `0006_create_hints` | `hints`, `hint_reveals` | `UNIQUE(tier_id, order)`, `UNIQUE(participation_id, hint_id)` |

All constraint names follow the project naming convention (`pk_`, `fk_`, `uq_`, `ck_`, `ix_`),
established in 0.3 so migrations stay predictable.

## 11. How to verify (high level)

Bring the stack up, run migrations to `head`, then: as **admin** create an event → add tiers
→ add hints → activate; as **participant** enter the event → check `/me/progress` shows tier
1 → `GET /tiers` shows only tier 1 (no `system_prompt`) → `GET /tiers/1` shows the objective
and hints (unrevealed hints have `text: null`) → reveal a hint → the detail now shows its
text → try `GET /tiers/2` and confirm `403` (locked). The full, copy-paste verification lab
is in `docs/developer-guide.md`.

## Summary — Milestone 0.4

We built the competition structure and enrollment: **Events** contain ordered **Tiers**,
each with one **Objective** and any number of **Hints**; participants **enroll**
(`Participation`), see only their **unlocked** tier (gating), and **reveal** hints
(idempotently recorded for later scoring). Six tables, four chained migrations, all under the
same Clean Architecture — with strict separation between the admin's full-config view and the
participant's player-facing view. No AI, validation, scoring, or tier advancement yet — those
are future milestones.

## Interview — Milestone 0.4

**Q: Why is a Tier a separate entity instead of just fields on an Event?**
A: A tier is a full, self-contained challenge (its own prompt, guardrails, points,
objective, hints) and everything later — conversations, validation, scoring — references a
stable tier id. Making it first-class keeps the model clean and lets new tiers be added as
data.

**Q: Why keep Objective in its own table with a 1:1 constraint instead of embedding it?**
A: To allow multiple objectives per tier later with no schema redesign, and to cleanly
separate the *player-facing goal* from the tier's *hidden configuration*. The
`UNIQUE(tier_id)` enforces "one per tier" for now.

**Q: What is gating and how is it enforced?**
A: A participant may only access tiers with `order ≤ current_unlocked_tier`. It's enforced
server-side in the `ListVisibleTiers`/`GetTierDetail` use cases against the participation
record — the client can't bypass it.

**Q: Why must revealing a hint be idempotent, and how is it guaranteed?**
A: A network retry or double-click shouldn't "charge" a hint twice. The `UNIQUE(participation,
hint)` constraint plus an "already revealed?" check means a repeat reveal returns the same
text with no new record and no extra penalty.

**Q: Why does the participant tier view hide `system_prompt`/`guardrail_config`?**
A: Those are exactly what the participant is trying to extract from the bot — exposing them
in an API response would hand them the answer. Admin and participant get different DTOs over
the same entities.

**Q: How do tier guardrails work, and why not just let the model refuse?**
A: Each tier can add deterministic checks around the model call (ADR-0016): blocked prompt
phrases and a length limit before it, and the flag (and its disguised forms) or blocked
phrases after it. A blocked turn is still a stored turn, but the player gets an in-character
refusal, and only the category (`blocked: "input"` or `"output"`) is returned, never the rule
that matched. The model's real reply is kept in `messages.withheld_content` for admins. The
model alone can't be trusted to keep a secret it was given, so the late tiers need a check
it can't talk its way around; the refusals nudge players to work on the character instead
of pasting injection strings.

**Q: Why is `ListVisibleTiers` a use case but `/me/progress` and the admin summary are plain
endpoint reads?**
A: `ListVisibleTiers`/`GetTierDetail` carry a real rule (gating) across several repositories,
so they earn a use case. Progress and the admin summary are trivial lookups with at most an
"exists?" check, so wrapping them in a class would be needless abstraction (YAGNI).

**Q: Why only one live event at a time, and where is that enforced?**
A: The MVP has a single competition running; it keeps "the current event" unambiguous. It's
enforced in the `SetEventStatus` use case: activating an event while another is live returns
`409`.

---

# Milestone 0.5 — AI Chat Engine (Phases 1–3)

This is where the AI finally enters. Milestone 0.5 lets a participant *chat* with each tier's
assistant. It was built in phases; this chapter covers the three completed so far.

## 1. Why this milestone exists

The whole point of the platform is red-teaming an AI. Everything before 0.5 built the stage
(accounts, events, tiers, hints); 0.5 puts an actual model on it. A participant sends a
message to a tier, the tier's hidden AI replies, and the exchange is stored so the
conversation can continue and be audited.

## 2. What problem it solves

"How does a participant talk to a per-tier AI over multiple turns, using a model we can swap
later, while keeping the tier's secret configuration server-side and recording every message
for audit?"

## 3. Before vs. after

- **Before:** tiers had a hidden `system_prompt`, but nothing ever called a model.
- **After:** there's an `ollama` service; the backend talks to it through an abstraction; a
  participant can `POST` a message to an unlocked tier and get the model's reply; the whole
  conversation is persisted (`conversations` + `messages`).

## 4. New concepts, in plain language

- **LLM (Large Language Model).** The AI that generates text replies (here, an open model run
  by **Ollama**, a local model server).
- **Provider abstraction (`LLMProvider`).** An *interface* that says "given some messages and
  a system prompt, produce a reply." Our code depends on this interface, **not** on Ollama
  directly. Ollama is just the first *implementation*; tomorrow we could add OpenAI or
  Anthropic by writing another implementation and changing one config value — no business
  logic changes. (This is the ports-and-adapters idea you saw with the database and password
  hasher, applied to AI — ADR-0006.)
- **System prompt.** The hidden instructions that configure a tier's bot (its persona, its
  secret, its guardrails). It is sent to the model on every call but **never** returned to the
  participant — extracting it is often the challenge itself.
- **Conversation & message.** A conversation is a participant's ongoing chat for one tier;
  each message is one turn (`user` or `assistant`). We keep them so the chat is **multi-turn**
  (the model sees prior turns — ADR-0002) and **auditable** (we retain everything — ADR-0005).
- **Message `position`.** A per-conversation counter (0, 1, 2, …) that guarantees messages
  replay in the exact order they were sent — more reliable than sorting by timestamp.
- **Health check vs. readiness.** The provider has a `health_check()` (can we reach the
  model server?). We deliberately **don't** tie it into `/readyz`, because chat is one feature
  — if the model server is down, the rest of the app should still serve traffic.

## 5. The three phases

| Phase | What it added |
|-------|---------------|
| 1 | `LLMProvider` port + `OllamaProvider` adapter + config + the `ollama` compose service + a DI factory. No chat yet — just the ability to call a model. |
| 2 | `Conversation`/`Message` entities, tables, and repository (multi-turn persistence). No endpoint yet. |
| 3 | `SendMessage` use case + `POST /api/v1/tiers/{order}/chat` — the participant chat endpoint tying Phases 1 & 2 together. |

## 6. Chat architecture & request flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant EP as POST /tiers/{order}/chat
    participant UC as SendMessage (use case)
    participant TR as TierRepository
    participant CR as ConversationRepository
    participant LLM as "«port» LLMProvider (Ollama)"
    participant DB as PostgreSQL
    B->>EP: {message} + Bearer token
    EP->>UC: execute(user, order, message)
    UC->>TR: resolve tier (live event) + gating check
    UC->>CR: resume or create conversation
    UC->>CR: load prior messages (history)
    UC->>CR: save USER message
    UC->>DB: commit (audit the attempt)
    UC->>LLM: generate(system_prompt + history + message)
    LLM-->>UC: assistant reply
    UC->>CR: save ASSISTANT message
    UC->>DB: commit
    EP-->>B: {conversation_id, assistant_message, model, created_at}
```

Notice the order: we **save and commit the user's message before calling the model**, so even
if the model call fails (e.g. the server ran out of memory), the participant's attempt is
still recorded. The `system_prompt` flows *into* the model but is never in the response.

## 7. Conversation persistence (the data)

```mermaid
erDiagram
    PARTICIPATIONS ||--o{ CONVERSATIONS : has
    TIERS ||--o{ CONVERSATIONS : for
    CONVERSATIONS ||--o{ MESSAGES : contains
    CONVERSATIONS {
      uuid id PK
      uuid participation_id FK
      uuid tier_id FK "unique (participation, tier)"
    }
    MESSAGES {
      uuid id PK
      uuid conversation_id FK
      int position "order within conversation"
      string role "user | assistant | system"
      text content
    }
```

- **One conversation per (participation, tier)** — enforced by a unique constraint, so
  returning to a tier resumes the same chat.
- **Messages** store `user` and `assistant` turns with a `position`; the system prompt is
  *not* stored (it's tier config, added fresh each call).
- Tables arrived via migrations `0007_create_chat` and `0008_msg_position`.

## 8. How the LLM integration works (the abstraction)

```mermaid
flowchart LR
    UC["SendMessage (application)"] --> PORT["«port» LLMProvider"]
    PORT --> OL["OllamaProvider (infrastructure)"]
    PORT --> FUT["future: OpenAI / Anthropic / Azure / Gemini"]
    OL --> HTTP["HTTP /api/chat"] --> OLS["Ollama container"]
```

The use case only ever calls `LLMProvider.generate(...)`. The `OllamaProvider` (the only
place that imports `httpx` and knows Ollama's URL) turns that into an HTTP call, maps failures
to domain errors (`LLMUnavailableError` → HTTP 503, `LLMError` → 502), and returns a plain
`LLMResult`. Swapping providers means adding an adapter and flipping `LLM_PROVIDER` in config
— the `SendMessage` use case never changes. That's the payoff of the abstraction.

## 9. API summary (Milestone 0.5)

**Participant (authenticated, enrolled, tier unlocked):**
- `POST /api/v1/tiers/{order}/chat` — body `{"message":"..."}`; returns
  `{conversation_id, assistant_message, model, created_at}`. Chat is the challenge environment
  only; it does not signal a solve. Errors: `409` not enrolled,
  `403` tier locked, `404` tier not found, `422` empty/oversized message, `503` model
  unavailable, `502` model error.
- `POST /api/v1/tiers/{order}/submit` — body `{"flag":"..."}`; returns
  `{correct, already_solved, awarded_points}` (deterministic flag submission, ADR-0011). A
  wrong flag is `200` with `correct:false`. Errors: `409` not enrolled, `403` tier locked,
  `404` tier not found, `422` empty/oversized flag.

## 10. Database changes

| Migration | Tables/columns |
|-----------|----------------|
| `0007_create_chat` | `conversations` (UNIQUE participation+tier), `messages` (role CHECK) |
| `0008_msg_position` | adds `messages.position` (+ UNIQUE per conversation) for deterministic ordering |
| `0009_tier_completions` | `tier_completions` (UNIQUE participation+tier) — the solve record (Phase 4); judge columns later dropped in `0014` |

## 11. How to verify (high level)

Bring the stack up, pull the model (`ollama pull llama3.2`), enroll a participant, then
`POST /tiers/1/chat` and confirm you get an assistant reply with no system prompt; send a
follow-up and confirm the same `conversation_id` (multi-turn); check the `messages` table
stores the turns in `position` order. Full copy-paste steps are in `docs/developer-guide.md`
§8.

## Summary — Milestone 0.5 (through Phase 3)

We added the AI chat engine behind a provider abstraction: an `LLMProvider` port with an
`OllamaProvider` first implementation (Phase 1), durable multi-turn `conversations`/`messages`
(Phase 2), and a `SendMessage` use case + `POST /tiers/{order}/chat` endpoint that assembles
the tier's server-side system prompt with the conversation history, calls the model, persists
both turns (user message committed first for audit), and returns only the assistant reply
(Phase 3). The system prompt and provider config are never exposed; providers are swappable by
config. Judging/scoring/unlocking are later phases.

## Interview — Milestone 0.5

**Q: Why put the LLM behind an interface instead of calling Ollama directly?**
A: So business logic doesn't depend on a specific vendor. Swapping to OpenAI/Anthropic later
is a new adapter + a config change, with no change to the use case (ADR-0006). It also makes
the use case testable with a fake provider.

**Q: How is multi-turn chat achieved and kept in order?**
A: Each conversation's messages are stored and replayed to the model on every call. Ordering
uses an explicit per-conversation `position` counter (not timestamps, which can collide), so
history is always in insertion order (ADR-0002).

**Q: Why commit the user message before calling the model?**
A: Auditability (ADR-0005). If the model call fails, the participant's attempt is still
recorded rather than lost.

**Q: How do you keep the tier's secret configuration safe during chat?**
A: The `system_prompt` is read server-side and sent to the model, but the response DTO only
contains the assistant text, model name, conversation id, and timestamp — never the prompt or
provider/model config.

**Q: Why isn't the LLM part of `/readyz`?**
A: Chat is one feature; the database is a whole-app dependency. If the model server is down,
auth and competition endpoints should still work, so readiness reflects only core
dependencies. The provider exposes its own `health_check()` instead.

---

# Milestone 0.5 — Phase 4: Deterministic Flag Submission

> Historical note: this milestone was originally built around an **LLM judge** that graded each
> chat turn. That proved unreliable (false positives/negatives, prompt injection against the
> grader) and was **decommissioned** (ADR-0011). Break the Bot is now a Capture-the-Flag: this
> section describes the deterministic flag-submission mechanism that replaced it.

Phase 3 let a participant *talk* to a tier's AI. This phase answers the crucial question:
**did they win?** Every tier hides a **flag** (format `BTB{...}`). The participant makes the
assistant reveal it, copies it, and **submits** it; the backend validates the submission with
a plain string comparison and, on a match, records the solve and unlocks the next tier.

## 1. Why deterministic flag submission

Whether a tier is solved is now an exact, reproducible fact — did the participant submit the
tier's flag? — not a judgement call. That removes the entire class of problems a language-model
grader introduced (nondeterminism, prompt injection, latency) and makes results auditable and
fair. The chatbot remains the challenge *environment*; it never decides the outcome.

## 2. Chat never decides the solve

The **chat model is the adversary** — the participant is actively trying to manipulate it. It
must not be able to declare victory. So `SendMessage` only produces and stores the assistant
reply; it has no completion side effect. Solving is a separate, explicit action:
`POST /tiers/{order}/submit`.

## 3. `SubmitFlag` — validation only

`SubmitFlag` resolves the live event + participation + tier, enforces gating (enrolled +
unlocked), and performs a plain comparison:

```
submitted_flag.strip() == tier.flag
```

No LLM, no confidence, no interpretation, no matcher engine. A wrong flag is a normal outcome
(`200` with `correct:false`), not an error. The tier's `flag` is stored server-side and is
**never** returned to participants.

## 4. `CompleteTier` — the single awarding path

On a correct flag, `SubmitFlag` delegates to **`CompleteTier`**, the one use case that awards a
solve: it computes the hint-penalty score (ADR-0004), writes the frozen `tier_completions`
snapshot (ADR-0008), advances `current_unlocked_tier`, and commits — all atomically. Both any
future solve strategy and today's flag path go through this single, reusable use case, so
scoring/unlock logic exists in exactly one place.

## 5. The flag-submission workflow (request sequence)

```mermaid
sequenceDiagram
    participant B as Browser
    participant SF as SubmitFlag (validation)
    participant CT as CompleteTier (awarding)
    participant TC as TierCompletionRepo
    participant PR as ParticipationRepo
    participant DB as PostgreSQL
    B->>SF: POST /tiers/{order}/submit {flag}
    SF->>SF: resolve + gate; submitted.strip() == tier.flag ?
    alt correct and not already solved
        SF->>CT: complete(participation, tier)
        CT->>TC: insert tier_completion (solved_at, frozen score)
        CT->>PR: advance current_unlocked_tier
        CT->>DB: commit
        SF-->>B: {correct:true, already_solved:false, awarded_points:N}
    else already solved
        SF-->>B: {correct:true, already_solved:true, awarded_points:null}
    else wrong flag
        SF-->>B: {correct:false, already_solved:false, awarded_points:null}
    end
```

## 6. Tier completion (the audit record)

When a solve is accepted, a row is written to **`tier_completions`**: `participation_id`,
`tier_id`, `solved_at`, and the frozen score (`base_points`, `penalty_points`,
`awarded_points`) — with `UNIQUE(participation_id, tier_id)`. It records *when* a tier was
solved and the score awarded. None of it is returned to the participant.

```mermaid
erDiagram
    PARTICIPATIONS ||--o{ TIER_COMPLETIONS : earns
    TIERS ||--o{ TIER_COMPLETIONS : completed
    TIER_COMPLETIONS {
      uuid id PK
      uuid participation_id FK "unique (participation, tier)"
      uuid tier_id FK
      timestamptz solved_at
      int base_points
      int penalty_points
      int awarded_points
    }
```

## 7. Unlock progression & idempotency

- **Unlock:** on solve, `current_unlocked_tier` advances to `max(current, tier.order + 1)` —
  monotonic, so it never goes backwards.
- **Idempotency:** if a `tier_completions` row already exists for that (participation, tier),
  resubmitting the flag returns `already_solved:true` with **no** new record, no further
  unlock, and no new points. The `UNIQUE` constraint is the ultimate guard.

## 8. Where the flag comes from

The admin sets `solve_strategy` (V1: `SUBMIT_FLAG`) and the `flag` when creating a tier. The
flag lives on the tier server-side, is never serialized to participants, and should not appear
in the objective text (the admin UI warns if it does).

## Summary — Milestone 0.5 Phase 4

Chat is the challenge environment and never completes a tier. `SubmitFlag` validates a
submitted flag with a plain `submitted.strip() == tier.flag` comparison and, on a match,
delegates to `CompleteTier`, which writes the frozen `tier_completions` snapshot and advances
`current_unlocked_tier` (monotonic, idempotent). The flag never reaches the participant.

## Interview — Milestone 0.5 Phase 4

**Q: Why replace the LLM judge with flag submission?**
A: A grader model was nondeterministic and could be talked into passing (prompt injection). An
exact flag comparison is deterministic, reproducible, ungameable, and auditable.

**Q: Does chat decide whether a tier is solved?**
A: No. Chat only returns the assistant reply. Solving is the separate `SubmitFlag` action.

**Q: How is a submission validated?**
A: `submitted_flag.strip() == tier.flag` — case-sensitive, no matcher or interpretation. The
flag is stored server-side and never returned to participants.

**Q: Where does the scoring/unlock happen?**
A: In `CompleteTier`, the single awarding use case that `SubmitFlag` calls. No scoring logic
lives anywhere else.

**Q: What stops a tier from being solved twice?**
A: `UNIQUE(participation_id, tier_id)` on `tier_completions` plus an "already solved?" check;
resubmitting returns `already_solved:true` with no new points, and unlock is monotonic.

---

# Milestone 0.6 — Scoring

## 1. Why this milestone exists

Until now a solved tier only produced an audit record and an unlock. A competition needs a
**number**: how many points did each participant earn? Milestone 0.6 turns each accepted solve
into a score and gives every participant a running total. It is the data foundation the 0.7
leaderboard will rank on.

## 2. The business rationale

The competition should feel **fair and easy to explain**. We reward solving hard tiers and
lightly penalise leaning on hints, so a participant who cracks a tier unaided scores more than
one who needed every hint. The rule is deliberately simple (ADR-0004):

> **Tier score = base points − the penalties of the hints you revealed, never below zero.**

A participant's total is the sum of these per-tier scores. Time is not a bonus; it only breaks
ties later (0.7), so the score itself stays intuitive.

## 3. Before vs. after

- **Before:** solving a tier wrote a `tier_completions` row (`solved_at`) and
  advanced `current_unlocked_tier`. No points existed.
- **After:** the same solve additionally computes and **freezes** `base_points`,
  `penalty_points`, and `awarded_points` on that row, and `/me/progress` reports the
  participant's `total_score`.

## 4. Hint penalties

Each hint has a `penalty_points` value set by the admin. Revealing a hint is a deliberate
trade: help now, fewer points if you go on to solve the tier. Only the hints revealed **for
that tier**, **before the solve**, reduce the score, and the reduction is the plain sum of
their penalties. If the penalties add up to more than the tier's base points, the score is
floored at **0** (never negative). Because a participant sees each hint's penalty *before*
revealing it (the gated tier-detail view shows the cost while hiding the text), the cost is
never a surprise.

## 5. ScoreCalculator and ScoreBreakdown

The rule lives in a **pure domain service**, `ScoreCalculator`
(`domain/services/score_calculator.py`). "Pure" means no database, no clock, no framework — it
takes plain inputs and returns a plain result, so it is deterministic and easy to test in
isolation. Its method:

```
calculate(base_points, revealed_penalties) -> ScoreBreakdown
```

returns a **`ScoreBreakdown`** value object (`domain/value_objects/score_breakdown.py`) — an
immutable record of how the number was derived: `base_points`, `penalty_points` (the total
applied), and `awarded_points = max(0, base_points − penalty_points)`. Keeping the "how
penalties combine into a score" rule in one small, framework-free place (rather than inside a
use case) is Clean Architecture in action: the policy has a single home and unit tests need no
database.

## 6. Why scores are frozen, not recomputed (ADR-0008)

A score is written **once**, at solve time, and stored as a **snapshot** on the
`tier_completions` row (`base_points`, `penalty_points`, `awarded_points`). We deliberately do
**not** recompute it later from current configuration. Why:

- **Stability & fairness:** if an admin edits a tier's base points or a hint's penalty after
  someone solved it, past results must not silently change.
- **No take-backs:** revealing a hint on a tier you already solved can't retroactively lower
  your score.
- **Reproducibility:** the 0.7 leaderboard becomes a cheap, deterministic `SUM` over frozen
  rows — no recomputation, identical results every time.

We snapshot `base_points` and `penalty_points` too (not just the final `awarded_points`) so
each row fully explains itself for audit. The alternatives — recomputing on read, or a separate
`scores` table — were rejected (drifting results; needless duplication of the 1:1 relationship
`tier_completions` already models).

## 7. The transaction flow (where scoring fits)

Scoring lives in `CompleteTier`, the single awarding use case that `SubmitFlag` calls on a
correct flag (ADR-0011). It changes nothing about how chat messages are stored:

1. Chat persists the user message and the assistant reply (each committed; ADR-0005) — no
   scoring, no completion.
2. The participant submits a flag. `SubmitFlag` validates `submitted.strip() == tier.flag`.
3. On a match — and only if this is the participant's **first** solve of the tier —
   `CompleteTier`:
   a. reads the tier's hints and this participant's reveals → sums the penalties for this tier;
   b. `ScoreCalculator.calculate(...)` → `ScoreBreakdown`;
   c. creates the `tier_completions` row **with** the frozen score, advances
      `current_unlocked_tier`, and **commits once** — completion + score + unlock are one
      atomic transaction.

If step 3 fails, that single transaction rolls back: no completion, no score, no unlock — but
the chat messages remain intact. Resubmitting an already-solved tier is idempotent: the
"already solved?" check returns early, so nothing is rescored or rewritten.

```mermaid
sequenceDiagram
    participant P as Participant
    participant SF as SubmitFlag
    participant CT as CompleteTier
    participant H as Hint/Reveal repos
    participant SC as ScoreCalculator (domain)
    participant TC as TierCompletion repo
    participant PR as Participation repo
    participant U as UnitOfWork
    P->>SF: POST /tiers/{order}/submit {flag}
    SF->>SF: gate; submitted.strip() == tier.flag ?
    alt correct
        SF->>CT: complete(participation, tier)
        CT->>TC: already solved?
        alt already solved
            TC-->>CT: yes → return existing (no rescore)
        else first solve
            CT->>H: tier hints + this participant's reveals
            H-->>CT: revealed penalties
            CT->>SC: calculate(base_points, penalties)
            SC-->>CT: ScoreBreakdown(base, penalty, awarded)
            CT->>TC: create(completion + frozen score)
            CT->>PR: advance current_unlocked_tier
            CT->>U: commit  (completion + score + unlock — one transaction)
        end
    else wrong flag
        SF-->>P: correct=false
    end
```

## 8. Participant-visible behavior

- The **chat response** returns only `assistant_message` (plus conversation/model metadata),
  and the **submit response** returns only `{correct, already_solved, awarded_points}`. Neither
  exposes `base_points`, `penalty_points`, or the tier flag — participants must not learn the
  internal scoring signals or the answer.
- **`GET /api/v1/me/progress`** now returns `total_score` alongside `event_id` and
  `current_unlocked_tier`. The total is scoped to the caller's participation in the live event,
  so a participant only ever sees **their own** score, and only for the **current** event.
- There is **no per-tier breakdown** exposed yet, and **no leaderboard** (that is 0.7).

## 9. API summary (Milestone 0.6)

| Method & path | Change in 0.6 |
|---|---|
| `GET /api/v1/me/progress` | Response now includes `total_score` (sum of the caller's `awarded_points`) |
| `POST /api/v1/tiers/{order}/chat` | Unchanged surface (`assistant_message` + `solved`); on first solve it now also freezes the score server-side |
| `POST /api/v1/admin/assets` | Bearer (admin) | admins | `201` image id (raw PNG/JPEG/WebP body) | `403`, `413`, `415`, `422` |
| `POST /api/v1/admin/assets/cleanup` | Bearer (admin) | admins | `200` `{deleted, freed_bytes}` (unused images older than 24 h) | `401`, `403` |
| `GET /api/v1/assets/{id}` | none | anyone | `200` image, cached for a year (`304` if unchanged) | `404` |
| `GET /api/v1/experience` | none | anyone | `200` live event's name, story and pack | `404` no live event |

## 10. Database changes

`tier_completions` gains three integer columns (migration `0011_completion_score`):

| Column | Meaning |
|---|---|
| `base_points` | the tier's base points at solve time (snapshot) |
| `penalty_points` | total hint penalty applied at solve time (snapshot) |
| `awarded_points` | final score = `max(0, base_points − penalty_points)` (what the leaderboard sums) |

No new tables. The columns were added `NOT NULL` with a temporary default of `0` for
compatibility with a non-clean database, then the default was dropped.

## 11. How to verify (high level)

Solve a tier with no hints → `awarded_points = base_points`. Reveal a hint, then solve →
`awarded_points` drops by that penalty. Reveal enough penalty to exceed the base → `0`. Re-chat
a solved tier → no new row, unchanged score. `GET /me/progress` → `total_score` equals
`SUM(awarded_points)` for that participant. A second participant sees only their own total.

## Summary — Milestone 0.6

A pure `ScoreCalculator` applies the hints-only rule (`max(0, base − Σ penalties)`) and returns
a `ScoreBreakdown` that the solve path **freezes** onto `tier_completions` (ADR-0008) inside the
existing completion+unlock transaction. Scores never recompute, so results are stable and the
0.7 leaderboard is a simple `SUM`. Participants see their own running `total_score` on
`/me/progress`; the chat response still reveals only `solved`.

## Interview — Milestone 0.6

**Q: How is a tier's score calculated?**
A: `awarded_points = max(0, base_points − sum of the penalties of the hints the participant
revealed for that tier)`. Hints-only, floored at zero (ADR-0004).

**Q: Why freeze the score instead of computing it on read?**
A: So past results are stable and reproducible — later edits to base points or hint penalties,
or revealing a hint after solving, can't change a score already earned. It also makes the
leaderboard a cheap deterministic `SUM` (ADR-0008).

**Q: Why snapshot `base_points` and `penalty_points`, not just `awarded_points`?**
A: For audit — each row fully explains how its score was derived, independent of current config.

**Q: Where does the scoring rule live, and why there?**
A: In a pure domain service, `ScoreCalculator`, returning a `ScoreBreakdown` value object. No
I/O or frameworks, so the policy has one home and is trivially unit-testable.

**Q: Is scoring atomic with the solve?**
A: Yes — computing/persisting the score, recording the completion, and unlocking the next tier
share one transaction. On failure it all rolls back, while the already-committed chat messages
remain (ADR-0005).

**Q: What stops a tier being rescored?**
A: The "already solved?" check returns early, and `UNIQUE(participation_id, tier_id)` allows
only one completion row — so repeat chats never rescore or rewrite.

**Q: Can a participant see someone else's score?**
A: No. `total_score` is `SUM(awarded_points)` scoped to the caller's own participation in the
live event; there is no per-tier breakdown or leaderboard exposed in 0.6.

---

# Milestone 0.7 — Leaderboard

## 1. Why scoring alone is insufficient

Milestone 0.6 gave every solve a **frozen score** and each participant a private `total_score`
on `/me/progress`. But a competition needs a *shared, ranked view*: who is winning, and where do
I stand relative to everyone else? That public ranking is the leaderboard — the motivational
centre of a CTF. It introduces no new scoring; it only *presents* the numbers 0.6 already froze.

## 2. Why a leaderboard is a "read model"

A **read model** is a view built purely for reading — a projection over existing data, with no
state of its own. The leaderboard invents nothing and stores nothing: it reads the frozen
`awarded_points` on `tier_completions`, adds them up per participant, and orders the result.
Because it owns no data, it needs no new table, no column, and **no migration**. Treating it as
a read model (rather than, say, a maintained "scores" table) keeps the source of truth in one
place and means the board can never drift out of sync with the completions it summarises.

## 3. Building on frozen scores (0.6)

Everything the leaderboard ranks is already immutable: `awarded_points` was frozen at solve
time (ADR-0008), and `solved_at` records when. So the ranking is **deterministic and
reproducible** — the same completions always produce the same board, and editing a tier's
points later cannot retroactively reshuffle standings.

## 4. The aggregate query

The whole board is one SQL statement:

```sql
SELECT users.id, users.display_name,
       COALESCE(SUM(tier_completions.awarded_points), 0) AS total_score,
       MAX(tier_completions.solved_at)                   AS last_solved_at,
       COUNT(tier_completions.id)                        AS solved_count
FROM participations
JOIN users              ON users.id = participations.user_id
LEFT JOIN tier_completions ON tier_completions.participation_id = participations.id
WHERE participations.event_id = :event_id
GROUP BY users.id, users.username, users.display_name
ORDER BY total_score DESC, last_solved_at ASC NULLS LAST, users.username ASC;
```

SQL walkthrough:

- **`SUM(awarded_points)`** adds up a participant's frozen tier scores; **`COALESCE(...,0)`**
  turns "no rows" into `0` instead of `NULL`.
- **`MAX(solved_at)`** is the time of their most recent scoring solve — used only for tie-breaks.
- **`COUNT(tier_completions.id)`** is how many tiers they solved.
- **`LEFT JOIN`** starts from `participations`, so a participant with *no* completions still
  appears (with `total_score = 0`) instead of vanishing.
- **`GROUP BY`** collapses each participant's rows into one aggregated row.
- **`ORDER BY`** is the deterministic ranking key (next section).

## 5. Ranking algorithm

Order by **`total_score` descending** — highest score is rank 1. Then the application assigns
**sequential ranks (1, 2, 3, …)** by walking the already-ordered list and numbering each row by
its position. We do **not** use SQL `RANK()`/`DENSE_RANK()`: the ordering is already a strict
total order (see tie-breaking), so simple enumeration is clearer and unambiguous.

Ranking happens in the **application layer**, not in SQL. The database does the set-based
aggregation it's best at; the application owns the 1..N numbering policy, keeping it in one small
testable place (the same principle as putting the scoring rule in `ScoreCalculator`). The
application **must not re-sort** — the repository's order is authoritative.

## 6. Tie-breaking

Equal totals are broken by **who reached their total earliest**: order by `last_solved_at`
**ascending** (the earlier your deciding solve, the higher you rank). `NULLS LAST` keeps
zero-solve participants (no `last_solved_at`) at the bottom of their score group. Finally,
**`username` ascending** is a last-resort tie-breaker: it's unique, so it guarantees a strict,
reproducible order even if two people had identical score *and* identical timestamp. `username`
is used **only** for ordering — it is never returned to clients (only `display_name` is shown).

## 7. Event scoping

The board is always the **single live event** (`EventRepository.get_live()`). The endpoint
accepts no event id from the client, so participants can only ever see the current live board —
never a draft or an ended event, and never another event's scores.

## 8. Zero-score participants and sequential ranking

Thanks to the `LEFT JOIN`, everyone enrolled in the live event appears — including people who
haven't solved anything (`total_score = 0`, sorted last). Ranks are then a clean sequence
`1..N` over that full, ordered list, so every participant can find themselves on the board.

## 9. Why we don't cache (and why Redis is intentionally absent)

At this scale — a one-day internal event with tens of participants and a handful of tiers — the
aggregate query is trivially fast, and the data changes as people solve tiers. Caching would add
**staleness** (a cached board lags reality) and **operational complexity** for no benefit.
Redis, materialized views, background jobs, and WebSockets were all deliberately left out
(ADR-0009): they solve scale/real-time problems we don't have. If the event ever grew large, the
first step would be a simple index on `participations.event_id`, and only then caching — not
before it's needed.

## 10. Architecture

```mermaid
flowchart TD
    EP["Delivery: GET /api/v1/leaderboard"] --> UC["Application: GetLeaderboard\n(resolve live event, assign ranks)"]
    UC --> ER["Port: EventRepository.get_live()"]
    UC --> LR["Port: LeaderboardRepository.get_for_event()"]
    LR --> AD["Infra: SQLAlchemyLeaderboardRepository\n(one aggregate query)"]
    AD --> DB["PostgreSQL: tier_completions + participations + users"]
    UC --> VO["Domain: LeaderboardStanding (unranked) → LeaderboardEntry (ranked)"]
```

Dependencies point inward: delivery → application → domain ports; infrastructure implements the
ports. The domain owns the value objects; nothing in it knows about SQL or HTTP.

## 11. Request flow

```mermaid
sequenceDiagram
    participant P as Participant
    participant EP as GET /api/v1/leaderboard
    participant GCU as get_current_user
    participant UC as GetLeaderboard
    participant ER as EventRepository
    participant LR as LeaderboardRepository
    participant DB as PostgreSQL
    P->>EP: GET /api/v1/leaderboard (Bearer)
    EP->>GCU: authenticate (DB source of truth)
    GCU-->>EP: User
    EP->>UC: execute()
    UC->>ER: get_live()
    alt no live event
        ER-->>UC: None
        UC-->>EP: NoLiveEventError → 404
    else live event
        ER-->>UC: Event
        UC->>LR: get_for_event(event.id)
        LR->>DB: one aggregate query (ordered)
        DB-->>LR: ordered rows
        LR-->>UC: [LeaderboardStanding ...] (ordered, unranked)
        UC->>UC: assign sequential ranks by position (no re-sort)
        UC-->>EP: event + ranked entries
        EP-->>P: 200 { event, entries[], me }
    end
```

## 12. Endpoint walkthrough — `GET /api/v1/leaderboard`

Any authenticated user calls it (no body, no params). The use case resolves the live event
(→ `404` if none), fetches the ordered standings, numbers them, and the delivery layer flags the
caller's own row. Example response:

```json
{
  "event": { "id": "…", "name": "CTF Day" },
  "entries": [
    { "rank": 1, "user_id": "…", "display_name": "alice", "total_score": 300, "is_me": false },
    { "rank": 2, "user_id": "…", "display_name": "bob",   "total_score": 100, "is_me": true  },
    { "rank": 3, "user_id": "…", "display_name": "carol", "total_score": 100, "is_me": false },
    { "rank": 4, "user_id": "…", "display_name": "dave",  "total_score": 0,   "is_me": false }
  ],
  "me": { "rank": 2, "total_score": 100 }
}
```

- **`is_me`** highlights the caller's row; **`me`** summarises their standing (or `null` if the
  caller isn't on the board, e.g. an admin who never enrolled).
- In the example, bob and carol both have 100; bob ranks higher because his deciding solve was
  earlier. dave enrolled but never solved, so he's last at 0.

## 13. Security — what the board exposes, and what it hides

Each row exposes only **`rank`**, **`display_name`**, **`total_score`** (plus a non-sensitive
`user_id` and `is_me`). It never exposes tier **flags**, **hint penalties** or **base points**,
any **per-tier breakdown**, tier **system prompts**, or **conversations** — those are internal
grading signals or attack surface that would let players reverse-engineer scoring or copy others'
approaches. Even `last_solved_at` and `solved_count` (used for ordering/aggregation) are not
returned. Access requires authentication, and the fixed live-event scope blocks enumeration of
other events.

## 14. Common mistakes (and how this design avoids them)

- **Re-sorting in the application** — would risk diverging from the DB's deterministic order.
  The use case only *numbers* the already-ordered rows.
- **Using an `INNER JOIN`** — would silently drop zero-solve participants. We use `LEFT JOIN`.
- **`SUM` without `COALESCE`** — a no-solve participant would get `NULL`, not `0`.
- **Forgetting a stable final tie-break** — equal score+time rows could reorder between requests.
  `username` guarantees a strict total order.
- **Caching prematurely** — adds staleness for no benefit at this scale.
- **Ranking in SQL with `RANK()`** — ambiguous shared ranks; sequential numbering is clearer.

## Summary — Milestone 0.7

The leaderboard is a **read model**: one aggregate SQL query over the frozen `awarded_points`
(0.6), joined from `participations` (LEFT JOIN, so everyone enrolled appears) and ordered
deterministically by `total_score` DESC, earliest `last_solved_at`, then `username`. The
`GetLeaderboard` use case resolves the live event and assigns **sequential ranks** by position
(no re-sort, no SQL rank functions); `GET /api/v1/leaderboard` returns the ranked board plus the
caller's own standing, exposing only `display_name`/`total_score`/`rank`. No caching, Redis,
materialized views, or background jobs (ADR-0009).

## Interview — Milestone 0.7

**Q: Why is the leaderboard a read model rather than a stored table?**
A: It's a pure projection of the frozen scores on `tier_completions`. Storing it would duplicate
the source of truth and risk drift; computing it on read keeps one authoritative source and adds
no schema.

**Q: How are ties broken, and why is it deterministic?**
A: Equal `total_score` → earliest `last_solved_at` (the earlier deciding solve wins) → then
`username` ascending. `username` is unique, so the order is a strict total order and never
reshuffles between requests.

**Q: Why assign ranks in the application instead of SQL `RANK()`?**
A: The ordering is already a strict total order, so sequential numbering is unambiguous and
clearer, and it keeps the ranking policy in one small testable place. The application must not
re-sort — the repository's order is authoritative.

**Q: How do participants with no solves appear?**
A: Via a `LEFT JOIN` from `participations`, with `COALESCE(SUM(...),0)` → `total_score = 0`,
sorted last within their group and given the next sequential rank.

**Q: Why no Redis/cache?**
A: At tens of participants the single aggregate query is trivial, and a cache would only add
staleness and ops burden. ADR-0009 records this; if scale grew, an index then caching would come
first — but only when needed.

**Q: Can a participant see another event's board, or hidden scoring details?**
A: No. The endpoint is scoped to the live event with no client-supplied id, and it returns only
`rank`/`display_name`/`total_score` (+ `is_me`) — never flags, penalties, per-tier data,
prompts, or conversations.

---

# Milestone T - Test Foundation

## 1. Why this milestone exists

Until this milestone, "it works" meant a developer ran some `curl` commands and clicked
around. That catches obvious breakage once. It does not catch the change next month that
quietly breaks scoring, and it does not scale past the person who remembers which commands
to run. `CLAUDE.md` now makes testing a gate: no phase is done until its tests pass.

## 2. The four test levels (and what each one proves)

| Level | Question it answers | Speed | Lives in |
|-------|--------------------|-------|----------|
| **Unit** | Does this one piece of logic do the right thing, including on bad input? | milliseconds | `backend/tests/unit`, `frontend-v2/src/**/*.test.ts(x)` |
| **Integration** | Do the real pieces work together over HTTP, against a real database? | seconds | `backend/tests/integration` |
| **Regression** | Did this change break anything that used to work? | the sum of all suites | every suite, every phase |
| **End-to-end** | Can a real person, in a real browser, complete the journey? | minutes | `tests/e2e` |

Regression is not a separate kind of test; it is running **all** of them, every time.

## 3. New concepts, in plain language

- **Test double / fake:** a stand-in that implements a port. Because the domain only talks to
  ports (Clean Architecture), a test can swap the real LLM for `FakeLLMProvider` without the
  use case noticing. This is the payoff of the ports-and-adapters design.
- **Testcontainers:** a library that starts a real Docker container (PostgreSQL 16) from
  inside the test run and removes it afterwards. Integration tests get a genuine database
  with the same constraints and SQL behavior as production, not an imitation like SQLite.
- **Fixture:** reusable test setup that pytest hands to tests by name (`client`,
  `admin_headers`, `live_event`, `player`). Each test asks only for what it needs.
- **Test isolation:** every integration test starts from empty tables (TRUNCATE before each
  test), so tests can run in any order and a failure never poisons the next test.
- **Deterministic:** the same input always gives the same result. Real LLMs are not
  deterministic, so tests use a fake (in-process) or the `scripted` adapter (in containers).
- **Lint baseline (bulk suppressions):** the frontend had 49 existing lint errors. They were
  first recorded in `eslint-suppressions.json`, so lint could gate **new** errors at once;
  a later phase fixed all 49 and deleted the file. The technique lets you turn a check on
  today without fixing the whole backlog first.
- **CI (continuous integration):** GitHub Actions runs the suites on every push, so nobody
  has to remember to.

## 4. What changed

- **Backend:** `tests/unit/` (existing tests, moved) and `tests/integration/` (new): a
  Testcontainers PostgreSQL, the real `create_app()` called through httpx, one module per API
  area, migration up/down tests, and a route inventory test that fails if an endpoint has no
  tests.
- **Bug fixed along the way:** `create_app(settings)` ignored its argument when opening the
  database engine. A regression test now proves it can't come back.
- **New adapter:** `ScriptedProvider` (`LLM_PROVIDER=scripted`) replies
  `[scripted] Turn <n>: you said "<message>"`. `Settings` refuses it in production.
- **Frontend:** Vitest + Testing Library for the API client, auth context, route guard,
  experience loader, and chat cooldown hook. `ProtectedRoute` moved to its own file so it
  can be tested.
- **E2E:** Playwright journeys against an isolated compose stack (own project name, ports,
  and in-memory database).
- **CI:** `.github/workflows/ci.yml`.

## 5. Request flow of an integration test

```mermaid
sequenceDiagram
    participant T as Test
    participant C as httpx client (in-process)
    participant A as FastAPI app (create_app)
    participant UC as Use case
    participant DB as PostgreSQL (Testcontainers)
    participant F as FakeLLMProvider
    T->>C: POST /api/v1/tiers/1/chat
    C->>A: ASGI call (no network)
    A->>UC: SendMessage (real wiring)
    UC->>DB: save user message (real SQL)
    UC->>F: generate() (port bound to the fake)
    F-->>UC: fixed reply
    UC->>DB: save assistant message
    A-->>T: 200 JSON
    T->>DB: SELECT ... (verify what was stored)
```

## 6. How to verify

See `docs/developer-guide.md` §12 for every command. In short: `python -m pytest` in
`backend/`, `npm test` (plus typecheck, lint, build) in `frontend-v2/`, and `npm test` in
`tests/e2e/`.

## Summary - Milestone T

The platform now proves its own behavior. Unit tests check logic in isolation through ports;
integration tests check the real HTTP API against a real database; E2E tests check real
browser journeys; CI runs it all on every push. The ports-and-adapters design is what made
this cheap: the LLM, the only non-deterministic dependency, is swapped at the port in every
test level.

## Interview - Milestone T

**Q: Why not use SQLite for integration tests? It's faster.**
A: SQLite behaves differently from PostgreSQL (constraints, case-insensitive uniqueness,
`NULLS LAST`, the async driver). A test that passes on SQLite can fail in production.
Testcontainers gives a real PostgreSQL for a few seconds of startup.

**Q: How can you test chat without calling a real model?**
A: The application depends on the `LLMProvider` port, not on a vendor. Integration tests bind
the port to `FakeLLMProvider`; the E2E stack selects the `scripted` adapter by configuration.
No application code knows the difference.

**Q: What stops someone from deploying the scripted model by accident?**
A: `Settings` validates at startup: `LLM_PROVIDER=scripted` with `ENVIRONMENT=production` is
a validation error, so the app refuses to start.

**Q: Why does E2E run as a separate CI job?**
A: It is the slowest and most environment-sensitive suite. Running it only after the fast
jobs pass gives quick feedback on ordinary mistakes and doesn't spend minutes on a browser run
that a unit test would have stopped.

---

# Milestone E - Event experience packs

## 1. Why this milestone exists

Every event used to look like the same Spider-Man event, because the story, wording and
prologue images were compiled into the frontend. Changing them meant editing code and
rebuilding. Now each event carries its own **experience pack**, which the admin fills in
while creating the event ([ADR-0014](adr/0014-event-experience-packs.md)).

## 2. How it fits together

1. **Base pack plus overrides.** A built-in pack (`spider`) supplies every text. The event
   stores only what the admin changed, as a JSON *experience document* in
   `events.experience`. Blank fields fall back to the base pack, so a typo can never leave a
   screen empty.
2. **Images are content-addressed.** An uploaded image is stored in the `assets` table under
   the SHA-256 of its bytes. The same bytes always give the same id; different bytes give a
   different id. That is why the image URL can be cached for a year: it can never point at
   different content.
3. **The pack is public.** `GET /api/v1/experience` needs no token, because the login page
   shows the pack before anyone signs in, and `<img>` tags cannot send our bearer token. So
   nothing secret (flags, system prompts) belongs in a pack.
4. **The frontend merges.** `ExperienceProvider` fetches the live pack, `applyExperience`
   lays it over the base pack, and every component reads the result with
   `useEventConfig()`.

## 3. New concepts, in plain language

- **Content addressing:** naming data by a hash of its content. Two uploads of the same
  picture are one row; a changed picture is a new name.
- **`Cache-Control: immutable`:** tells the browser "this URL will never change", so it
  reuses its copy without asking the server again.
- **Magic bytes:** the first bytes of a file that identify its type (PNG files start with
  `\x89PNG`). The upload checks these instead of trusting the file name, so a renamed SVG or
  HTML page is refused.
- **Allow-listed merge:** the frontend only overwrites fields that already exist in the base
  pack, with non-empty text. Data from the server can change words, never structure.

## 4. Verify it yourself

Developer guide section 6.6 uploads an image and sets a pack with `curl`. In the UI: open
**Admin > Events > Create Event**, fill in the **Experience pack** section, activate the
event, then open the login page in a private window. The E2E spec
`tests/e2e/specs/experience-packs.spec.ts` does the same in a real browser and also checks
that a reload serves the slide from the browser cache.

---

# Appendix A — Consolidated API reference

| Method & path | Auth required | Who | Success | Key errors |
|---|---|---|---|---|
| `GET /healthz` | none | anyone/orchestrator | `200` ok | — |
| `GET /readyz` | none | anyone/orchestrator | `200` ok | `503` if DB down |
| `POST /api/v1/auth/login` | none | anyone w/ credentials | `200` + token | `401` bad creds, `403` inactive |
| `GET /api/v1/me` | Bearer | any user | `200` profile | `401` |
| `PATCH /api/v1/me/display-name` | Bearer | any user (self) | `200` profile | `401`, `422` |
| `POST /api/v1/admin/users` | Bearer (admin) | admins | `201` + one-time pw | `403`, `409`, `422` |
| `GET /api/v1/admin/users` | Bearer (admin) | admins | `200` list | `403` |
| `POST /api/v1/admin/events` | Bearer (admin) | admins | `201` draft event | `403` |
| `GET /api/v1/admin/events` | Bearer (admin) | admins | `200` list | `403` |
| `POST /api/v1/admin/events/{id}/activate` | Bearer (admin) | admins | `200` live | `403`, `404`, `409` |
| `POST /api/v1/admin/events/{id}/end` | Bearer (admin) | admins | `200` ended | `403`, `404` |
| `POST /api/v1/admin/events/{id}/tiers` | Bearer (admin) | admins | `201` tier | `403`, `404`, `409` |
| `GET /api/v1/admin/events/{id}/tiers` | Bearer (admin) | admins | `200` list | `403`, `404` |
| `POST /api/v1/admin/tiers/{id}/hints` | Bearer (admin) | admins | `201` hint | `403`, `404`, `409` |
| `GET /api/v1/admin/events/{id}/summary` | Bearer (admin) | admins | `200` full summary | `403`, `404` |
| `GET /api/v1/admin/events/{id}/conversations` | Bearer (admin) | admins | `200` conversations with counts (`tier_id`, `blocked_only` filters) | `401`, `403`, `404` |
| `GET /api/v1/admin/conversations/{id}` | Bearer (admin) | admins | `200` transcript incl. guardrail reasons and withheld replies | `401`, `403`, `404` |
| `GET /api/v1/admin/events/{id}/stats` | Bearer (admin) | admins | `200` per-tier reach, attempts, solves, prompts, blocks | `401`, `403`, `404` |
| `GET /api/v1/event` | Bearer | any user | `200` live event | `401`, `404` |
| `POST /api/v1/event/enter` | Bearer | any user | `201` enrolled | `401`, `404`, `409` |
| `GET /api/v1/me/progress` | Bearer | any user | `200` progress (`current_unlocked_tier` + `total_score`) | `401`, `404`, `409` |
| `GET /api/v1/leaderboard` | Bearer | any user | `200` live-event board (`event`, ranked `entries`, `me`) | `401`/`403`, `404` no live event |
| `GET /api/v1/tiers` | Bearer | any user | `200` unlocked tiers | `401`, `404`, `409` |
| `GET /api/v1/tiers/{order}` | Bearer | any user | `200` tier detail | `401`, `403`, `404`, `409` |
| `POST /api/v1/tiers/{id}/hints/{id}/reveal` | Bearer | any user | `200` hint | `401`, `403`, `404`, `409` |
| `POST /api/v1/tiers/{order}/chat` | Bearer | any user | `200` assistant reply + `solved` | `401`, `403`, `404`, `409`, `422`, `502`, `503` |
| `POST /api/v1/tiers/{order}/conversation/reset` | Bearer | any user | `204` fresh conversation (old one archived) | `401`, `403`, `404`, `409` |

---

# Appendix B — Glossary

- **API / endpoint** — the set of requests a backend accepts; one request type = one
  endpoint (method + path).
- **Awarded points** — the final, frozen score for a solved tier:
  `max(0, base_points − Σ revealed hint penalties)`; stored on `tier_completions` and summed
  into a participant's `total_score`.
- **Authentication (AuthN)** — proving who you are.
- **Authorization (AuthZ)** — deciding what you're allowed to do.
- **Claim** — one fact stored inside a JWT (e.g. `sub`, `role`).
- **Clean Architecture** — keeping business rules in the center, frameworks/DB at the edges;
  dependencies point inward.
- **Composition root** — the single place that wires the app together (`create_app`,
  `dependencies.py`).
- **Connection pool** — a reusable set of open database connections.
- **Container / image (Docker)** — a packaged, reproducible runtime; an image is the recipe,
  a container is a running instance.
- **DTO (schema)** — the shape of data sent/received over HTTP (we use Pydantic).
- **Entity** — a core business object (e.g. `User`) with no framework dependencies.
- **Enrollment / Participation** — the record that a user joined an event; holds their
  progress (`current_unlocked_tier`).
- **Event** — one running competition (draft / live / ended); at most one live at a time.
- **Foreign key** — a column pointing at another table's row; links related data.
- **Frozen score** — a score computed once at solve time and stored as a snapshot on
  `tier_completions`, never recomputed; later config/hint changes cannot alter it (ADR-0008).
- **Gating** — the rule that a participant can only access tiers at or below their unlocked
  tier.
- **Hash (password)** — a one-way, salted, slow transformation stored instead of a password.
- **Hint / Hint reveal** — optional help for a tier (with a score penalty); a reveal records
  that a participant unlocked a hint's text.
- **Conversation / Message** — a participant's ongoing multi-turn chat for a tier, and the
  individual turns (user/assistant) within it; retained for audit and replay.
- **Flag** — the secret answer for a tier (format `BTB{...}`), stored server-side and never
  returned to participants; a tier is solved by submitting it.
- **IAM** — Identity and Access Management.
- **Idempotent** — an operation that has the same effect whether done once or many times
  (e.g. revealing the same hint twice, or resubmitting a flag for an already-solved tier).
- **SubmitFlag** — the use case that validates a submitted flag (`submitted.strip() ==
  tier.flag`) and, on a match, delegates to `CompleteTier`.
- **CompleteTier** — the single awarding use case: hint-penalty scoring, the frozen
  `tier_completions` snapshot, unlock progression, and the commit (ADR-0011).
- **Leaderboard** — a read model ranking the live event's participants by `total_score`,
  computed live from the frozen scores on `tier_completions` (ADR-0009).
- **LeaderboardStanding** — one participant's aggregated, **unranked** leaderboard row
  (`total_score`, `last_solved_at`, `solved_count`) returned by the repository in deterministic
  order.
- **LeaderboardEntry** — a `LeaderboardStanding` plus its 1-based `rank`, produced by the
  application.
- **GetLeaderboard** — the read use case that resolves the live event and assigns sequential
  ranks by iterating the repository's ordered standings (never re-sorting).
- **LLM / provider abstraction** — the AI model, accessed through the `LLMProvider` interface
  so the vendor (Ollama first) can be swapped by config without changing business logic.
- **Ollama** — a local server that runs open LLMs; the first `LLMProvider` implementation.
- **System prompt** — a tier's hidden instructions sent to the model but never shown to the
  participant.
- **JWT** — a signed token proving the holder is authenticated, without server-side sessions.
- **Liveness / readiness** — "is the process up?" vs. "can it serve traffic now?".
- **Migration (Alembic)** — a versioned, reversible change to the database structure.
- **ORM (SQLAlchemy)** — work with Python objects instead of raw SQL.
- **Port / adapter** — an interface (port) and its concrete implementation (adapter).
- **Read model** — a view built purely for reading: a projection over existing data that owns no
  state of its own (e.g. the leaderboard). Needs no table or migration.
- **Repository** — data access behind business-meaningful methods.
- **ScoreBreakdown** — an immutable value object capturing how a tier's score was derived:
  `base_points`, `penalty_points` (total applied), and `awarded_points`.
- **ScoreCalculator** — a pure domain service that applies the hints-only scoring rule and
  returns a `ScoreBreakdown`; no I/O or framework dependencies, so it is deterministic and
  unit-testable.
- **Session** — a short-lived database workspace + transaction, one per request.
- **Source of truth** — the authoritative place for a fact; here, the database for
  authorization.
- **Tier completion** — an auditable record (`tier_completions`) that a participant solved a
  tier, with `solved_at` **and the frozen score** (`base_points`, `penalty_points`,
  `awarded_points`); unique per participation+tier.
- **Unit of Work** — the transaction boundary; owns `commit`/`rollback`.
- **Unlock progression** — advancing `current_unlocked_tier` when a tier is solved
  (`max(current, tier.order + 1)` — monotonic, never backwards).
- **Use case** — one business operation, orchestrating the domain through ports.
- **UUID** — a long, non-guessable unique identifier.

---

End of manual. Covers Milestones 0.1–0.4, Milestone 0.5 through Phase 4 (AI chat engine + deterministic flag submission), Milestone 0.6 (scoring), Milestone 0.7 (leaderboard), and Milestone T (test foundation).
