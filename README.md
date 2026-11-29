# University Grading and Registration System (UGS)
### Kotebe University of Education (KUE)

A modern, full-stack Academic Information, Semester Registration, and Grade Governance Management System engineered for **Kotebe University of Education**. The platform unifies the entire student academic lifecycle—from semester registration and course enrollment to continuous assessment mark entry, multi-tier grade review and approval, academic standing computation, transcript generation, institutional clearance for withdrawals, and academic grievance resolution.

---

## System Architecture: Microservices Architecture

The backend is split into **nine independently deployable Node.js/Express microservices** behind a single **nginx API Gateway**. Each service owns one bounded context of the university domain, its own layered code (routes → controllers → services → repositories), its own models, and the migrations for the tables it owns. The React client still talks to one address (`http://localhost:5000/api/v1` and `/ws`), so the frontend did not change.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   Vite + React 19 Client (SPA)                        │
└───────────────────────────────────▲────────────────────────────────────┘
                                    │ HTTP REST /api/v1  ·  WebSocket /ws
┌───────────────────────────────────▼────────────────────────────────────┐
│  API Gateway (server/api-gateway)                                      │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ nginx: public entry point, port 5000                             │  │
│  │ per-IP rate limiting · WebSocket upgrade · JSON errors · real IP │  │
│  └────────────────────────────────┬─────────────────────────────────┘  │
│  ┌────────────────────────────────▼─────────────────────────────────┐  │
│  │ api-gateway Node app, port 4000                                  │  │
│  │ config/index.js (service URLs) · routes/ → controllers/ (proxy)  │  │
│  │ aggregated /health · X-Request-ID · /internal/* never exposed    │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└──┬──────┬──────┬──────┬──────┬──────┬──────┬──────┬──────┬────────────┘
   ▼      ▼      ▼      ▼      ▼      ▼      ▼      ▼      ▼
 identity academic registration grading withdrawal complaint notification report audit
  :5001   :5002     :5003      :5004    :5005      :5006      :5007      :5008  :5009
   │        │         │          │        │          │       (WebSocket)   │      │
   │        └── internal RPC (POST /internal/rpc/:fn) ─┘          ▲          │      │
   │                                                              │ consume  │      │
   │   every service ─► outbox_events ─► outbox relay ─► Apache Kafka ───────┘      │
   │                   (same DB)         (per service)   topics ugs.<service>.events│
   ▼                                                                          ▼      ▼
┌────────────────────────────────────────────────────────────────────────┐
│          PostgreSQL 16  (university_grading, shared database)          │
│   each service migrates only the tables it owns                         │
│   (migration history table: pgmigrations_<service>)                     │
│   outbox_events: transactional outbox in front of Kafka                 │
└────────────────────────────────────────────────────────────────────────┘
        ▲ cache misses only
┌───────┴────────────────────────────────────────────────────────────────┐
│   Redis 7 (cache-aside, fail-open): grading scale, policy, settings,    │
│   current semester, lookup lists, withdrawal reasons                    │
└────────────────────────────────────────────────────────────────────────┘
```

### Services and ownership

| Service | Port | Public routes (`/api/v1/...`) | Tables owned (migrations) |
| :--- | :--- | :--- | :--- |
| **identity-service** | 5001 | `/auth`, `/users`, `/students`, `/teachers` | `roles`, `role_permissions`, `users`, `refresh_tokens` |
| **academic-service** | 5002 | `/departments`, `/programs`, `/courses`, `/academic-calendar`, `/academic-years`, `/semesters`, `/lookups` | `departments`, `programs`, `courses`, `program_courses`, `teachers`, `students`, `academic_years`, `semesters` |
| **registration-service** | 5003 | `/registration-periods`, `/semester-registrations`, `/student/registrations` | `registration_types`, `registration_periods`, `registration_period_types`, `semester_registrations` |
| **grading-service** | 5004 | `/offerings`, `/assessments`, `/grade-submissions`, `/grading`, `/settings`, `/system` | `course_offerings`, `course_enrollments`, `assessments`, `assessment_scores`, `grade_scales`, `grade_scale_entries`, `final_grades`, `grade_submissions`, `grade_submission_reviews`, `department_assessment_templates`, `university_settings`, `academic_policies`, `policy_excluded_courses` |
| **withdrawal-service** | 5005 | `/withdrawal-requests`, `/student/withdrawal-requests` | `withdrawal_reason_categories`, `withdrawal_requests`, `withdrawal_clearances` |
| **complaint-service** | 5006 | `/complaints`, `/student/complaints`, `/teacher/complaints` | `complaints` |
| **notification-service** | 5007 | `/notifications`, `/announcements`, WebSocket `/ws` | `notifications`, `announcements`, `outbox_events` |
| **report-service** | 5008 | `/reports`, `/students/:id/transcript`, `/students/:id/performance`, `/teacher/*`, `/student/*` (workspaces) | none (read-only) |
| **audit-service** | 5009 | `/audit` | `audit_logs` (+ immutability trigger) |
| **Apache Kafka** (infrastructure) | 9092 (9094 from the host) | Event streaming: one topic per service, `ugs.<service>.events` | none (events retained 7 days) |
| **Redis** (infrastructure) | 6379 (6381 from the host) | Cache for read-heavy reference data | none (cache only, no persistence) |

### How the services communicate
- **API gateway = nginx + Node app** (`server/api-gateway/`):
  - **nginx** (`nginx.conf`, `Dockerfile.nginx`) is the public entry point on port 5000. It limits each client IP to about 1000 requests per 15 minutes, upgrades `/ws` WebSocket connections, forwards the real client IP, and returns JSON errors (429, 503, 504, 404). It sends `/api/`, `/ws` and `/health` to the Node app. Its upstream address is in `upstream.docker.conf` (Docker) or `upstream.local.conf` (local).
  - **The Node app** (`server.js`, `app.js`, `Dockerfile`) decides which service receives each request. `config/index.js` holds every service URL. Each `routes/<service>.routes.js` claims that service's paths, and `routes/index.js` mounts them in order (first match wins, so `/student/registrations` goes to registration-service before `/student` goes to report-service). `controllers/` streams requests to the service (`proxy.controller.js`), proxies the WebSocket to notification-service (`websocket.controller.js`) and reports the health of every service (`health.controller.js`). `middleware/` adds an `X-Request-ID`, logging, the JSON 404 and the error handler.
  - A service that is down gets a JSON 503 within 5 s (`CONNECT_TIMEOUT_MS`). Slow responses are allowed up to 30 s (`PROXY_TIMEOUT_MS`).
  - Any `X-Internal-Key` header sent from outside is removed.
- **Internal RPC**: when a service needs data owned by another (e.g. report-service needs the grade scale from grading-service), it calls `POST /internal/rpc/:fn` on the owner through `@ugs/shared/rpc/clients.js`. Each owner whitelists what it publishes in `routes/internalRoutes.js`. Errors keep their original status and `kind`.
- **Event streaming (Apache Kafka + transactional outbox)**: real-time events (`OFFERING_UPDATED`, `AUDIT_LOG_CREATED`, …) are recorded with `broadcastEvent()` from `@ugs/shared/events/eventBus.js`.
  - **Outbox write:** each call inserts a row into the `outbox_events` table. Pass `{ client }` to make the event part of the caller's own transaction, so it is saved only if that transaction commits.
  - **Outbox relay → Kafka:** every service runs a relay (`@ugs/shared/events/outboxRelay.js`, started by `startService`). It publishes that service's events, in order, to its Kafka topic `ugs.<service>.events`. A row is marked published only after Kafka acknowledges it (idempotent producer, `acks=all`). The relay wakes instantly on PostgreSQL `LISTEN/NOTIFY`, with a 2 s polling fallback.
  - **Kafka down:** events stay in the outbox; the relay retries with backoff (up to 10 s) and sends the backlog as soon as Kafka is back. Nothing is lost.
  - **Kafka → browsers:** notification-service consumes all topics as consumer group `notification-service` (`services/eventConsumer.js`) and pushes events over WebSocket. Delivery is at-least-once, so it drops duplicates by outbox id, and it skips events older than 1 hour as stale for a live UI. Committed offsets mean a restarted notification-service resumes where it stopped.
  - **More consumers:** any new service (SMS, email, analytics) can consume the same topics with its own consumer group, without changing the producers. Kafka keeps events for 7 days, so they can be replayed.
  - **Monitoring:** every service's `/health` shows its outbox backlog and Kafka failures; notification-service's also shows the consumer status.
- **Caching (Redis, cache-aside)**: services cache read-heavy, rarely changing data with `cached()` from `@ugs/shared/cache/index.js`. Keys are `ugs:<namespace>:<name>`.
  - **What is cached:**

    | Owner | Cached data |
    | :--- | :--- |
    | grading-service | Active grade scale, academic policy, university settings. Report-service and academic-service reach these over RPC, so they benefit too. |
    | academic-service | Current semester; departments, semesters, academic years and programs lookups |
    | withdrawal-service | Reason categories |

    academic-service also runs its calendar maintenance (closing ended semesters, creating future ones) at most every 5 minutes, using a Redis flag, instead of on every `/lookups` request.
  - **Always fresh:** each service clears its own namespace whenever it changes that data (`invalidate()`). identity-service also clears academic's lookups when accounts change, because departments show their head teacher. The seed and demo-data reset clear everything. Every key also expires after 10 minutes (`CACHE_TTL_SECONDS`) as a safety net.
  - **Fail-open:** if Redis is down or slow (500 ms limit), reads go straight to PostgreSQL. If an invalidation cannot reach Redis, that service bypasses the cache and retries in the background until the stale entries are removed, so outdated data is never served.
  - Every service's `/health` shows cache status (connected, hits, misses).
- **Internal security**: `/internal/*` endpoints require the `X-Internal-Key` header (`INTERNAL_API_KEY`) and are never proxied by the gateway.
- **Shared database**: the 36-table schema has foreign keys across every domain, and many workflows run inside one ACID transaction (for example, a withdrawal approval that updates enrollments, grades and student status together). To keep those guarantees, all services use the same PostgreSQL database. Each service writes and migrates only its own tables. Splitting into one database per service is a possible next step, but it would need sagas in place of these transactions.
- **Audit trail**: `logAudit()` (shared) writes to `audit_logs` inside the caller's own transaction, then publishes `AUDIT_LOG_CREATED`. audit-service serves the read side.

---

## Code Organization: Per-Service Layered Structure

Every microservice keeps the same **Layered (N-Tier) pattern** the system has always used:

```
  Gateway ─► routes/ ─► middleware/ ─► controllers/ ─► services/ ─► repositories/ ─► PostgreSQL
                                                                         ▲
                                                           models/ (table schema)
                                                           migrations/ (owned tables)
```

1. **Routes (`routes/`)**: URL routing, HTTP verbs, Zod validation binding. `routes/index.js` mounts the service's routers under `/api/v1`; `routes/internalRoutes.js` lists the functions published to other services.
2. **Middleware (`middleware/`)**: each service's own entry point to JWT authentication, CASL authorization (`requireAbility`, `requireRoles`, `enforceDeptScope`) and validation. Rate limiting happens once, in the nginx API gateway. Shared implementations come from `@ugs/shared`, plus any middleware specific to that service.
3. **Controllers (`controllers/`)**: read params/body, call services, format JSON, publish real-time events.
4. **Services (`services/`)**: business rules, department scoping, transactions, audit logging.
5. **Repositories (`repositories/`)**: parameterized SQL, joins, pagination, `withTransaction(client)`.
6. **Models (`models/`)**: one file per owned table (table name, primary key, columns, referenced tables, JSDoc row type), derived from the migrations.
7. **Migrations (`migrations/`)**: SQL migrations for the owned tables, recorded in `pgmigrations_<service>`.

---

### Physical Directory Layout

#### Backend Microservices (`server/`)
```
server/
├── package.json                    # npm workspaces root: dev/start all, migrate all, seed
├── .env                            # optional shared fallback config for local development
├── api-gateway/                    # API Gateway: nginx (port 5000) in front of a Node app (port 4000)
│   ├── config/index.js             # service URLs (IDENTITY ... AUDIT), ports, timeouts
│   ├── routes/                     # index.js + one <service>.routes.js per microservice
│   ├── middleware/                 # requestLogger (X-Request-ID), notFound, errorHandler, index
│   ├── controllers/                # proxy, websocket (/ws), health (all services)
│   ├── app.js  server.js           # Express app + HTTP server (WebSocket upgrades)
│   ├── package.json                # @ugs/api-gateway
│   ├── .env  .env.example          # API_GATEWAY_PORT, timeouts, *_SERVICE_URL
│   ├── Dockerfile  .dockerignore   # Node app image
│   ├── nginx.conf  Dockerfile.nginx  # nginx: rate limit, WebSocket, JSON errors → Node app
│   └── upstream.docker.conf  upstream.local.conf  # where nginx finds the Node app
├── shared/                         # @ugs/shared library used by every service
│   ├── config/                     # env.js, database.js (pg pool, withTransaction), services.js (registry)
│   ├── middleware/                 # auth, authorize (CASL), validate, security, errorHandler, internalAuth
│   ├── utils/                      # errors, jwt, password, idGenerator, gpaCalculator, response, auditLogger, auditWriter
│   ├── cache/index.js              # Redis cache: cached(), invalidate(), fail-open
│   ├── events/                     # eventBus.js (broadcastEvent → outbox), outboxRelay.js (outbox → Kafka), kafka.js (client, topics)
│   ├── rpc/                        # rpcServer, rpcClient, clients (service-to-service calls)
│   └── bootstrap/                  # createServiceApp(), startService()
├── services/
│   ├── identity-service/
│   │   ├── app.js  server.js  package.json
│   │   ├── Dockerfile  .dockerignore   # container image for this service
│   │   ├── .env  .env.example          # this service's configuration (.env is git-ignored)
│   │   ├── routes/                 # authRoutes, userRoutes, index, internalRoutes
│   │   ├── middleware/             # index.js (auth, RBAC, validation)
│   │   ├── controllers/            # authController, userController
│   │   ├── services/               # authService, userService
│   │   ├── models/                 # Role, RolePermission, User, RefreshToken
│   │   ├── repositories/           # userRepository
│   │   ├── validators/             # authValidator, userValidator
│   │   └── migrations/             # 001_auth_identity, 009_user_created_by
│   ├── academic-service/           # academic + lookup routes/controllers/services,
│   │                               # department/program/course/calendar/lookup repositories,
│   │                               # migrations 002, 003_academic_calendar, 012
│   ├── registration-service/       # registration layer, migrations 003_registration, 010, 011
│   ├── grading-service/            # offering, assessment, gradebook, submission, settings layers,
│   │                               # migrations 004, 005, 008, 013
│   ├── withdrawal-service/         # withdrawal layer, migration 006
│   ├── complaint-service/          # complaint layer, migration 014
│   ├── notification-service/       # notification layer + config/websocket.js, migration 007
│   ├── report-service/             # report + workspace layers (read-only, no migrations)
│   └── audit-service/              # audit layer, migration 015
├── scripts/
│   ├── run-all.js                  # start every service + the api-gateway Node app (--watch for dev)
│   ├── migrate-all.js              # run each service's migrations in dependency order
│   └── free-port.js                # free ports 5000–5009 before dev
└── seed/                           # @ugs/seed: seeds the shared database
```

At the repository root, `docker-compose.yml` runs the full stack. The root `.env` holds the Postgres credentials and published ports. `client/` has its own `Dockerfile` (Vite build served by nginx), `nginx.conf`, `.dockerignore` and `.env`.

Every service folder has the same layout: `Dockerfile`, `.dockerignore`, `.env`/`.env.example`, `app.js`, `server.js`, `package.json`, `routes/`, `middleware/`, `controllers/`, `services/`, `models/`, `repositories/`, `migrations/` (and `validators/` where it validates request bodies).

#### Frontend Client Application (`client/`)
```
client/
├── index.html                      # HTML document entry point
├── vite.config.js                  # Vite configuration, plugins, and path aliases (@/*)
├── src/ (or root client/)
│   ├── main.jsx                    # React root rendering and top-level providers
│   ├── App.jsx                     # Application root component
│   ├── routes/                     # Client Route Definitions & Access Guards
│   │   ├── AppRouter.jsx           # Master route switch and Suspense boundaries
│   │   ├── ProtectedRoute.jsx      # Role-based route protection guard
│   │   ├── adminRoutes.jsx         # Administrative feature routes
│   │   ├── deptHeadRoutes.jsx      # Department Head feature routes
│   │   ├── teacherRoutes.jsx       # Teacher feature routes
│   │   ├── studentRoutes.jsx       # Student self-service routes
│   │   └── sharedRoutes.jsx        # Login, profile, notifications, not found
│   ├── features/                   # Feature-Based Presentation Modules
│   │   ├── admin/                  # Users, Departments, Courses, Calendar, Enrollment, Approvals, Settings, Audit
│   │   ├── dept-head/              # Account provision, Department courses/students/teachers, Approvals, Reports
│   │   ├── teacher/                # Dashboard, My courses, Assessments, Entermark grid, Reports, Complaints
│   │   ├── student/                # Semester registration, Courses, Assessment marks, Grades, Reports, Withdrawals
│   │   ├── auth/                   # Login page with demo credentials
│   │   ├── reports/                # Registration & withdrawal cross-reports
│   │   └── shared/                 # User profile, notifications center, 404 page
│   ├── components/                 # Reusable Presentation Components
│   │   ├── ui/                     # Accessible UI elements (buttons, inputs, dialogs, badges, cards)
│   │   ├── layout/                 # AppLayout, Sidebar, Header, Breadcrumbs
│   │   ├── common/                 # PageHeader, DataTable, Loading skeletons, ConfirmDialog
│   │   ├── registration/           # RegistrationCountdown, RegistrationStatusBadge
│   │   └── charts/                 # Recharts visualization wrappers
│   ├── context/                    # React Context Providers
│   │   ├── AuthProvider.jsx        # User session, login, logout, and token refresh state
│   │   ├── LookupsProvider.jsx     # Cached reference data (departments, semesters, scales)
│   │   └── ThemeProvider.jsx       # Dark / Light theme preference provider
│   ├── store/                      # Client State Management Modules
│   ├── api/                        # Axios API Client Adapters
│   │   ├── client.js               # Axios instance with interceptors for auth headers
│   │   ├── auth.js                 ├── academics.js           ├── audit.js
│   │   ├── complaints.js           ├── grades.js              ├── lookups.js
│   │   ├── notifications.js        ├── offerings.js           ├── registration.js
│   │   ├── reports.js              ├── settings.js            ├── student.js
│   │   ├── teacher.js              ├── users.js               └── withdrawals.js
│   ├── lib/                        # Client-Side Utilities & Document Engines
│   │   ├── export.js               # CSV, Excel, and generic PDF export helpers
│   │   ├── transcript-pdf.js       # Vector PDF transcript generator for KUE
│   │   ├── grade-results-pdf.js    # Department course results PDF generator
│   │   ├── registration-report-pdf.js # Registration & withdrawal report PDF generator
│   │   ├── grading.js              # Client-side grade calculation and validation
│   │   └── websocket.js            # WebSocket client with auto-reconnect and event listeners
│   └── styles/                     # CSS Design Tokens, Layout, and Theming
```

---

## 1. Functional Requirements

### 1.1 Authentication & Credential Management
- **Dual-Identifier Authentication**: Users authenticate using either their system-assigned unique username or their official academic identifier (Student ID: `UGR/xxx/yy` or Teacher Employee Number: `EMP/xxx`) together with their password.
- **Dual-Token Session Strategy**:
  - Short-lived Access Token (15-minute expiration) transmitted in HTTP Authorization headers (`Bearer <token>`) or `ugs_token` cookies.
  - Long-lived Refresh Token (7-day expiration) stored securely with SHA-256 cryptographic hashing in the `refresh_tokens` database table.
  - Refresh rotation and revocable sessions: Refreshing issues a new token pair and verifies revocation status (`revoked_at`).
- **Forced Password Reset Lifecycle**: When accounts are provisioned, `must_change_password` is flagged `true`. Users are prompted to establish a custom password upon first login.
- **Self-Service Profile & Password Management**: Authenticated users can update their first name, last name, phone number, and change their password by validating their existing current password.
- **Account State & Deactivation**: Administrators and Department Heads can toggle user accounts between `active` and `inactive` states, requiring an explicit deactivation reason for governance tracking.

---

### 1.2 Role-Based Access Control (RBAC) & Scoped Permissions
The system enforces strict multi-tier access control across four standardized roles:

| Role | Role Identifier | Scope & Domain Authority | Default Home Route |
| :--- | :--- | :--- | :--- |
| **System Administrator** | `admin` | University-wide global administrative authority across all departments, users, settings, calendar, registration periods, approvals, audits, and policies. | `/admin/reports` |
| **Department Head** | `dept_head` | Scoped authority over their designated academic department. Supervises departmental courses, students, teachers, course offerings, grade approvals, and missing grade alerts. | `/dept-head/reports` |
| **Teacher / Instructor** | `teacher` | Scoped to assigned course offering sections. Configures course assessments, records continuous assessment marks, submits final grades, and responds to course grievances. | `/teacher` |
| **Student** | `student` | Self-service portal. Registers for active semesters, tracks enrolled courses, inspects assessment marks, views official grades and GPA, requests withdrawals, files complaints, and exports transcripts. | `/student/registrations` |

---

### 1.3 User & Identity Provisioning
- **Role-Delimited Provisioning**:
  - Administrators can provision any user across any role and department.
  - Department Heads can provision Teachers and Students directly into their own department.
- **Automated Identifier Generation**:
  - Students: Generates structured institutional IDs (e.g., `UGR/262626/13`).
  - Teachers: Generates employee numbers (e.g., `EMP/1001`).
- **Automated Email Suggestion**: Generates standardized institutional email addresses (`firstname.lastname@kue.edu.et` or department-prefixed variations) based on entered user attributes.
- **Temporary Password Generator**: Generates cryptographically randomized alphanumeric passwords with special characters for initial distribution.
- **Creator Traceability (`created_by`)**: Tracks which administrative user provisioned each account, ensuring Department Heads retain view access to records they created even during institutional transitions.
- **Data Export & Batch Handover**: User rosters and initial credentials can be exported directly to CSV or Microsoft Excel (`.xlsx`) formats for administrative distribution.
- **Credential Delivery & SMS Limitation**: Mobile phone numbers are captured and stored in user profiles; however, the current implementation lacks an automated SMS gateway integration. Temporary credentials cannot be dispatched directly to mobile handsets via SMS upon creation and must be distributed manually (see [Section 7: System Limitations](#7-system-limitations)).

---

### 1.4 Academic Structure & Curriculum Management
- **Department Management**:
  - Create, view, update, and manage academic departments with unique codes (2–6 characters) and titles.
  - Assign a Head Teacher (`head_teacher_id`) from active faculty members.
- **Degree Programs**:
  - Configure undergraduate and graduate degree programs linked to parent departments.
  - Define program duration in years (1–7 years) and total credit hour completion requirements.
  - Program status lifecycle: `active` or `archived`.
- **Course Catalog**:
  - Maintain centralized course inventory with unique alphanumeric course codes (up to 10 characters), titles, credit hours (1–6 credits), academic level (100–900 series), and department ownership.
  - Support course archiving to prevent deletion of historical course records with existing enrollments.
- **Program Curriculum Mapping (`program_courses`)**:
  - Map courses to specific degree programs by year of study (Year 1 to 7) and academic term (`first`, `second`, `summer`).
  - Flag courses as required core subjects or elective offerings.

---

### 1.5 Academic Calendar & Semester Lifecycle
- **Academic Years**: Define fiscal/academic cycles (e.g., `2025/2026`, `2026/2027`) with strict start and end dates. Exactly one academic year can be flagged as active/current (`is_current = true`).
- **Semesters**:
  - Partition academic years into terms: `first`, `second`, or `summer`.
  - Maintain chronological sort order, operational start/end dates, grade submission deadlines, and withdrawal deadlines.
  - Manage status transitions: `upcoming` → `active` → `closed`.
  - Enforce constraint: Grade submission deadline must be on or after the semester end date.
  - Single active semester constraint: Exactly one semester is designated as current university-wide.

---

### 1.6 Semester Registration Management
- **Registration Periods**:
  - Administrators open, schedule, toggle, or close semester registration windows bound to a specific semester.
  - Define window start dates and registration deadlines.
  - Associate permissible registration program types (`regular`, `extension`, `weekend`).
- **Student Self-Service Registration**:
  - Eligible students view currently open registration periods.
  - Submit semester registration specifying their study program type and dining service status (`cafe` vs `non_cafe`).
  - Prevent duplicate submissions for the same semester via database uniqueness constraints (`UNIQUE (student_id, semester_id)`).
  - Students can edit or cancel registrations while in `pending` status.
- **Administrative Registration Governance**:
  - Filter and inspect registration applications by semester, department, program, registration type, cafe status, and status (`pending`, `registered`, `rejected`, `cancelled`).
  - Approve or reject registrations with reviewer notes and timestamps.
  - Bulk approval/rejection capabilities for batch processing.

---

### 1.7 Course Offerings & Student Enrollment
- **Course Offering Configuration**:
  - Create section-specific offerings for active semesters (e.g., Section 1, Section 2).
  - Assign a designated instructor (`teacher_id`), target year of study (Year 1–5), room assignment, schedule string, and student capacity (1–500 students).
  - Enforce uniqueness: A course cannot have duplicate section numbers within the same semester (`UNIQUE (course_id, semester_id, section)`).
- **Student Enrollment**:
  - Enroll students into specific course offerings.
  - Track enrollment status (`enrolled`, `dropped`, `withdrawn`, `completed`) and repeat flags (`is_repeat`).
  - Prevent over-enrollment beyond section capacity.

---

### 1.8 Assessment Management & Entermark Gradebook
- **Assessment Configuration**:
  - Instructors configure course assessments under six categories: `assignment`, `quiz`, `midterm`, `final`, `practical`, and `project`.
  - Set maximum raw marks (1–1000) and percentage weights (0.5%–100%).
  - Total weight validation: Requires total assessment weights to sum to exactly 100.0% before grades can be submitted.
  - Uniqueness constraint: Assessment titles within an offering must be unique (`offering_id, lower(name)`).
- **Assessment Release Control**:
  - Instructors toggle `is_released` to control whether students can view assessment marks on their portal.
- **Entermark Score Grid**:
  - Real-time tabular grade entry interface supporting continuous auto-saving and batch score updates.
  - Computes weighted total, running percentages, projected letter grade, and pass/fail indicators dynamically.
  - Gradebook locking: Automatically locks score modification once an offering's final grades have been submitted.
  - Adjustment audit justification: If scores are modified after initial entry, an audit adjustment reason is recorded.
- **CSV & Excel Import/Export**:
  - Export student mark sheets to formatted CSV and Excel files.
  - Bulk import assessment marks with automatic validation against maximum scores and enrollment IDs.

---

### 1.9 Multi-Tier Grade Approval & Publishing Workflow
The system implements a rigid three-stage governance workflow to ensure academic integrity:

```
┌─────────────────┐       Submit Grades       ┌──────────────────────┐
│     TEACHER     │ ────────────────────────> │   DEPARTMENT HEAD    │
│ Enters marks &  │   Status: 'submitted'     │ Reviews distribution │
│ verifies 100%   │                           │ & anomalies          │
└─────────────────┘                           └──────────┬───────────┘
                                                         │
                                  Approve                │ Reject with Feedback
                         ┌───────────────────────────────┴──────────────────────────────┐
                         ▼                                                              ▼
              ┌──────────────────────┐                                     ┌──────────────────────┐
              │  OFFICIALLY APPROVED │                                     │  RETURNED TO DRAFT   │
              │ Status: 'approved'   │                                     │ Status: 'rejected'   │
              └──────────┬───────────┘                                     └──────────────────────┘
                         │
                         │ Publish Officially
                         ▼
              ┌──────────────────────┐
              │  REGISTRAR / ADMIN   │
              │ Status: 'published'  │
              │ • Updates transcripts│
              │ • Notifies students  │
              └──────────────────────┘
```

1. **Stage 1 — Submission (Teacher)**:
   - Teacher submits finalized grades along with optional submission notes.
   - Status changes to `submitted`. Offering grade status advances to `submitted`.
   - Notification dispatched to the Department Head.
2. **Stage 2 — Departmental Review (Department Head)**:
   - Department Head inspects score distribution curves, pass/fail counts, and at-risk students.
   - **Approve**: Department Head approves submission (`stage = 'department'`, `decision = 'approved'`). Status becomes `approved`.
   - **Reject**: Department Head rejects submission with mandatory feedback comments (`decision = 'rejected'`). Status returns to `draft`/`rejected`, unlocking the gradebook for teacher revisions.
3. **Stage 3 — Official Publishing (Registrar / Admin)**:
   - System Administrator / Registrar performs final institutional audit.
   - Grades can only be published if previously approved by the department.
   - Publishing locks final grades (`status = 'published'`), stamps publication timestamps, and generates automated in-app notifications to all enrolled students.

---

### 1.10 Grading Policies, GPA Calculation & Academic Standing
- **Configurable University Grading Scale**:
  - Maintains an active grading scale with letter grades, percentage boundaries, and Grade Points (GP):
    - `A` (90.00% – 100.00% | 4.00 GP)
    - `A-` (85.00% – 89.99% | 3.75 GP)
    - `B+` (80.00% – 84.99% | 3.50 GP)
    - `B` (75.00% – 79.99% | 3.00 GP)
    - `B-` (70.00% – 74.99% | 2.75 GP)
    - `C+` (65.00% – 69.99% | 2.50 GP)
    - `C` (60.00% – 64.99% | 2.00 GP)
    - `D` (50.00% – 59.99% | 1.00 GP)
    - `F` (0.00% – 49.99% | 0.00 GP)
  - Strict scale validation: Unique letter grades, contiguous non-overlapping ranges covering 0.00% to 100.00% with no gaps > 0.01%, grade points bounded between 0.00 and 5.00.
- **Academic Policy Configuration**:
  - Minimum Pass Mark (default: `50.00%`).
  - Repeat Policy (`latest`, `highest`, `all` attempts).
  - Incomplete (`I`) Policy (`exclude` from GPA or treat `as_fail`).
  - Withdrawal (`W`) Policy (`exclude` from GPA calculation).
  - Honors GPA Threshold (default: `3.50`).
  - Academic Probation GPA Threshold (default: `2.00`).
  - At-Risk Student Margin (default: `10.00%` above pass mark).
  - Policy Excluded Courses (courses exempt from standard GPA calculations).
- **GPA Computation Engine**:
  - **Semester GPA (SGPA)**: \(\frac{\sum (\text{Credit Hours} \times \text{Grade Points})}{\sum \text{Credit Hours}}\) for graded courses completed within a specific semester.
  - **Cumulative GPA (CGPA)**: Weighted cumulative grade point average across all completed semesters in the student's academic history.
  - **Academic Standing Determination**:
    - \(\text{CGPA} \ge 3.50\) \(\rightarrow\) **Dean's List / Honors**
    - \(2.00 \le \text{CGPA} < 3.50\) \(\rightarrow\) **Good Standing**
    - \(\text{CGPA} < 2.00\) \(\rightarrow\) **Academic Probation**

---

### 1.11 Transcripts & Official Document Generation
- **Student Academic Transcript**:
  - Aggregates complete biographical details (Student Name, Student ID, Department, Program, Program Type, Admission Year).
  - Organizes records by chronological academic years and semesters.
  - Lists course codes, course titles, credit hours, raw percentage scores, letter grades, and earned grade points.
  - Computes per-semester summary rows: Total Credits Registered, Credits Completed, Total Grade Points Earned, SGPA, and cumulative CGPA.
  - Calculates degree progress: Total Credits Earned vs Total Required Credits.
- **Automated Client-Side PDF Generation**:
  - Directly generates vector PDF transcripts using `jsPDF` and `jspdf-autotable`.
  - Includes official **Kotebe University of Education** institutional headers, university motto, student biographical metadata table, structured semester grade tables, academic standing badges, and registrar signature lines.
  - One-click direct background download with no popup blockers or page redirects.

---

### 1.12 Student Withdrawals & Multi-Office Clearance
- **Withdrawal Scope Levels**:
  - `course`: Withdraw from a single course section.
  - `semester`: Terminate registration and enrollments for the current semester.
  - `university`: Complete institutional withdrawal and departure from the university.
- **Structured Reason Categories**: Predefined categories (`Health / Medical`, `Financial Reasons`, `Family Emergency`, `Academic Difficulty`, `Personal / Relocation`).
- **Four-Stage Institutional Clearance Workflow**:
  - Every withdrawal request automatically instantiates mandatory clearance checkpoints across four administrative offices:
    1. **Department Office** (academic standing and property check)
    2. **Library Office** (borrowed book returns and fines check)
    3. **Housing / Proctor Office** (dormitory key and property surrender)
    4. **Registrar Office** (final academic file closure)
  - Authorized administrative officers record clearance status (`pending`, `approved`, `rejected`) and operational remarks.
- **Automated Withdrawal Side Effects**:
  - Upon final approval by the Registrar:
    - `course`: Sets course enrollment to `withdrawn`, assigns special grade `W`, and updates final grades.
    - `semester`: Withdraws all course enrollments for the semester, assigns `W` grades, and cancels semester registration (`status = 'cancelled'`).
    - `university`: Withdraws all active and upcoming course enrollments, cancels registrations, and updates the student's master academic status to `withdrawn`.
    - Automated notification sent to the student.

---

### 1.13 Academic Grievances & Complaints Management
- **Student Grievance Filing**:
  - Students file complaints targeting general academic concerns or specific enrolled courses.
  - Configurable Priority levels: `Low`, `Normal`, `Medium`, `High`, `Urgent`.
  - Automatic unique reference number generation (e.g., `CMP-2026-001`).
  - Students can modify details or cancel complaints while in `pending` status.
- **Faculty & Administrative Resolution**:
  - Department Heads and assigned instructors review complaints filed for their respective department/courses.
  - Accept complaints into review (`status = 'in_review'`).
  - Provide official written resolution responses (`status = 'resolved'`).
  - Server-side cursor and offset pagination with full-text search across reference numbers, course codes, and complaint descriptions.

---

### 1.14 Reporting & Administrative Dashboards
- **System Administrator Dashboard**:
  - University-wide enrollment, active student counts, course offerings, pending grade submissions, and registration metrics.
  - Real-time audit log event stream.
- **Department Head Dashboard & Reports**:
  - **Missing Grades Report**: Real-time identification of course offerings past or approaching the grade submission deadline with unsubmitted final grades, complete with instructor contact info.
  - **Course Results Report**: Course-by-course performance breakdown: total enrolled, graded count, pass percentage, average percentage score, and distribution counts across letter grades (`A`, `B`, `C`, `D`, `F`, `W`, `I`).
  - **GPA Roster Report**: Searchable, paginated student GPA rankings filterable by department, program type, year of study, and academic standing (`Good Standing`, `Dean's List`, `Academic Probation`).
  - **Grade Distribution Analytics**: Visual distribution charts highlighting departmental grade variance.
- **Withdrawals & Registration Cross-Report**:
  - Tabular and visual cross-analysis comparing student registration intake (Regular, Extension, Weekend, Cafe vs Non-Cafe) against withdrawal volumes across scopes.
  - Filterable by specific academic semester or all historical periods with vector PDF export.

---

### 1.15 Notifications & Announcements
- **In-App Notification Center**:
  - Real-time alerts for twelve event triggers: `system`, `announcement`, `assignment`, `enrollment`, `marks_released`, `grade_published`, `grade_approved`, `grade_rejected`, `grade_attention`, `approval_required`, `registration`, and `withdrawal`.
  - Unread count badges, individual mark-as-read, and bulk mark-all-read operations.
  - Embedded deep-links directing users straight to the affected page (e.g., clicking a published grade notification navigates directly to `/student/grades`).
- **Broadcast Announcements**:
  - Administrators post system announcements targeted by audience: `all`, `student`, `teacher`, or `dept_head`.

---

### 1.16 Centralized Immutable Audit Trail
- **Comprehensive Activity Logging**: Automatically captures administrative, departmental, and grading actions:
  - Actor context: User ID, username, full name, role, email.
  - Department context: Department ID, department name, code.
  - Action types: `create`, `update`, `approve`, `reject`, `delete`, `other`.
  - Entity tracked: Entity type (e.g., `grade_submission`, `user`, `course`, `semester_registration`, `withdrawal`), entity ID, entity name.
  - JSON state snapshots (`details`): Captures prior state (`before`) and updated state (`after`).
  - Network metadata: Client IP address and browser User-Agent string.
- **Database-Enforced Immutability**: Protected by a native PostgreSQL `BEFORE UPDATE OR DELETE` trigger (`trg_audit_logs_immutable`) that blocks any attempt to modify or delete audit log entries.
- **Audit Viewer**: Filterable by action type, entity type, actor, department, and date range with JSON difference inspection.

---

### 1.17 System Administration & Governance
- **University Identity Settings**:
  - Manage university branding stored in singleton configuration (`university_settings` where `id = 1`): Institution Name, Short Name, Motto, Address, Official Email, Phone, Website, and Registrar Name.
  - Changes instantly propagate to client navigation headers, report summaries, and PDF export templates.
- **System Backup & Demo Data Management**:
  - JSON database backup endpoint (`/api/v1/system/backup`) allowing administrators to export table records for disaster recovery.
  - Controlled demo data reset functionality.

---

## 2. Non-Functional Requirements

### 2.1 Security & Protection Attributes
- **Password Security & Hashing**:
  - Passwords hashed using `bcryptjs` with a work factor of 10 salt rounds.
  - Passwords are never stored or logged in plaintext.
- **Token Cryptography & Storage**:
  - JSON Web Tokens signed with HMAC-SHA256 (`HS256`).
  - Separate distinct secrets for Access Tokens (`JWT_SECRET`) and Refresh Tokens (`JWT_REFRESH_SECRET`).
  - Refresh tokens stored as SHA-256 hashes in the database; plaintext tokens never persist.
- **Defense-in-Depth HTTP Security**:
  - Standardized `Helmet` integration: Enforces `X-Frame-Options: DENY` (anti-clickjacking), `X-Content-Type-Options: nosniff` (anti-MIME-sniffing), `Strict-Transport-Security` (HSTS max-age 1 year), and removes `X-Powered-By`.
  - CORS strictly configured to validate authorized origins with credential support (`credentials: true`).
- **Request Input Sanitization & Injection Prevention**:
  - Global middleware strips null bytes (`\0`) and script tags from request bodies and query parameters.
  - 100% of database interactions utilize parameterized SQL queries (`$1, $2, ...`), completely eliminating SQL Injection vulnerabilities.
  - Request payloads validated at route boundaries using strict `Zod` schemas before hitting controllers.
- **Rate Limiting & Abuse Prevention**:
  - All rate limiting is enforced by nginx at the API gateway (`server/api-gateway/nginx.conf`), keyed on the real client IP, before a request reaches any Node process:
    - **Login** (`/api/v1/auth/login`): 15 attempts per IP, then 1 more per minute, to stop brute-force credential stuffing.
    - **All API calls** (`/api/*`): about 1000 requests per 15 minutes per IP.
  - Rejected requests get HTTP 429 with a `Retry-After` header and a JSON error body.
  - Counters live in nginx memory. Move them to Redis only if you run more than one gateway instance.
- **Service-to-Service Security**:
  - Internal endpoints (`/internal/rpc/:fn`) require the shared `X-Internal-Key` header (`INTERNAL_API_KEY`). Services refuse to start in production without it.
  - Only the API gateway is published. The microservices and the api-gateway Node app are reachable only on the private Docker network.
  - The gateway never routes `/internal/*`, and nginx plus the api-gateway both strip any `X-Internal-Key` header sent by a client.
  - Each service publishes to other services only the functions listed in its `routes/internalRoutes.js`.
- **Authorization Attribute Verification**:
  - Controller and repository checks enforce tenant/department boundaries. Teachers cannot inspect gradebooks of courses they do not instruct; Department Heads cannot approve submissions outside their department.

---

### 2.2 Performance & Responsiveness
- **Database Connection Pooling**:
  - Native PostgreSQL client pool (`pg.Pool`) configured with configurable maximum connections (`DB_POOL_MAX`, default: 10 per service).
  - Idle connection timeout (`10,000ms`) and acquisition timeout (`5,000ms`) prevent pool exhaustion and thread starvation.
  - Execution duration monitoring: Automatically warns on slow database queries exceeding 250ms in development mode.
- **Database Indexing Strategy**:
  - Targeted B-tree indexes applied on all foreign key references, status columns, and timestamp sorting columns (e.g., `idx_final_grades_status`, `idx_audit_logs_created_at`, `idx_semester_reg_sem_status`).
  - Case-insensitive unique indexes on user identifiers: `lower(username)` and `lower(email)`.
- **Client Bundle Optimization**:
  - Route-level code splitting using `React.lazy()` and `Suspense` across all feature modules.
  - Initial vendor chunk separation ensures rapid first-contentful-paint (FCP).
- **Server-Side Caching (Redis)**:
  - Reference data read on almost every request (grade scale, academic policy, university settings, current semester, lookup lists) is served from Redis after the first read. In testing, the grading service answered 48 of 57 such reads from the cache.
  - A warm `/lookups` request takes about 150 ms instead of about 1.2 s cold, mostly because calendar maintenance now runs at most every 5 minutes instead of on every request.
- **Client-Side Reference Data Caching**:
  - `LookupsProvider` loads university reference data (departments, semesters, academic years, programs, grade scales, university branding) once upon authentication and caches it in memory, eliminating redundant network roundtrips.

---

### 2.3 Scalability & Concurrency
- **Independently Scalable Microservices**:
  - Each of the nine services is its own process and container, so a busy area (e.g. grading-service during grade submission week) can be scaled, redeployed or restarted without touching the others.
  - Services keep no session state in memory; every request carries a JWT that each service validates itself.
  - Each service has its own database connection pool (`DB_POOL_MAX`, default 10), sized so all nine stay under PostgreSQL's default `max_connections` (100).
- **Scaling beyond one instance per service**: running several copies of the same service needs three changes:
  - nginx rate-limit counters would have to move to a shared store such as Redis
  - each notification-service copy would need its own Kafka consumer group (or a shared pub/sub) so every copy receives every event for its own WebSocket clients; producers and topics stay unchanged
  - nginx's upstream would need to list or discover every gateway copy
- **Event-Driven Real-Time Updates**:
  - Services record events (`broadcastEvent()`) in the transactional outbox. Their relays stream them to Kafka, and notification-service consumes them and fans them out over WebSocket, so concurrent users (e.g. a teacher entering marks while the department head watches approvals) stay in sync without polling.
  - Recording an event is a single local database insert, so a slow or unavailable notification-service never delays the request that triggered it.
- **Cursor & Offset Pagination**:
  - Heavy listing endpoints (Complaints, Audit Logs, Users, GPA Rosters, Registrations) enforce pagination limits, preventing large memory allocations when database volume scales.

---

### 2.4 Data Integrity & Consistency
- **ACID Transaction Management**:
  - Multi-step state changes executed inside `withTransaction(async (client) => { ... })` wrappers.
  - Automatic `ROLLBACK` on any unexpected failure or constraint violation, ensuring partial updates never corrupt database state.
- **Consistency Across Microservices (shared database)**:
  - All services use one PostgreSQL database, so foreign keys still protect relationships across service boundaries, and multi-table workflows (e.g. approving a withdrawal, publishing grades) still commit or roll back as one transaction.
  - Each service writes and migrates only the tables it owns (its `migrations/` folder, history in `pgmigrations_<service>`).
  - Cross-service calls are reads only (internal RPC). Writes always happen in the service that owns the data.
  - Audit entries are written inside the caller's own transaction, so an action and its audit record are saved together or not at all.
  - Startup migrations take a database lock and wait their turn, so services starting at the same time never run schema changes concurrently.
- **Relational Integrity Rules**:
  - Strict Foreign Key constraints prevent orphan records (`ON DELETE CASCADE` for dependent sub-entities like assessment scores; `ON DELETE RESTRICT` or `ON DELETE SET NULL` for academic entities).
  - Check constraints ensure valid domains (e.g., `credit_hours BETWEEN 1 AND 6`, `duration_years BETWEEN 1 AND 7`, `marks >= 0`, `capacity BETWEEN 1 AND 500`).
- **Audit Immutability**:
  - Native PostgreSQL trigger `trg_audit_logs_immutable` guarantees that audit records cannot be altered or purged through any standard SQL query.

---

### 2.5 Reliability, Availability & Fault Tolerance
- **Centralized Error Handling Architecture**:
  - Custom error hierarchy (`AppError`, `NotFoundError`, `ValidationError`, `ConflictError`, `ForbiddenError`, `UnauthorizedError`).
  - Standardized JSON error response schema:
    ```json
    {
      "error": {
        "kind": "validation",
        "message": "Please correct the highlighted fields.",
        "fieldErrors": { "email": "Please enter a valid email address." }
      }
    }
    ```
  - Graceful handling of PostgreSQL native error codes (`23505` unique violation, `23503` foreign key violation) preventing raw database stack trace leakage.
- **Fault Isolation Between Services**:
  - A failing or stopped service affects only its own features. The gateway answers its routes with a JSON `503` within 5 s (`CONNECT_TIMEOUT_MS`) while every other service keeps working. Slow but healthy responses are allowed up to 30 s.
  - A service that depends on a stopped one over internal RPC (e.g. report-service on grading-service) returns a clean `503` instead of crashing.
  - `GET /health` on the gateway reports each service and shows `degraded` when any is unreachable.
- **No Lost Events (Kafka + Transactional Outbox)**:
  - Events are stored in `outbox_events` before they are sent to Kafka. Tested failure cases:
    - **Kafka stopped:** API requests still succeeded in about 0.1 s. Events waited in the outbox and reached a still-connected browser, in order, once Kafka was back. The relay published them within 1 s of Kafka being healthy; the consumer took about 20 s more while Kafka re-formed its consumer group.
    - **notification-service stopped:** events went into Kafka, and on restart the consumer resumed from its committed offset and delivered them.
  - Normal latency, from commit to Kafka, is about 14 ms.
  - Events written with `{ client }` follow their transaction: kept on COMMIT, discarded on ROLLBACK. A failed event write is isolated by a savepoint and never aborts the business transaction.
- **Cache Failures Never Break or Corrupt Data**:
  - With Redis stopped, every endpoint kept working against PostgreSQL.
  - With Redis frozen while a department was created, reads bypassed the cache and showed the new department. After Redis recovered, its old cached list was cleared before being used again.
- **Self-Healing Containers**:
  - Every container has a Docker health check and `restart: unless-stopped`, and dependent containers start only after the services they rely on are healthy.
  - nginx re-resolves the api-gateway's address every 10 s, so a recreated container is picked up without restarting nginx.
- **WebSocket Heartbeat & Reconnection**:
  - Server executes a 30-second ping/pong heartbeat interval to clean up stale/dead socket connections.
  - Client automatically detects socket drops and reconnects with exponential backoff.
- **Graceful Process Shutdown**:
  - Listens for `SIGINT` and `SIGTERM` signals to cleanly drain the PostgreSQL connection pool and close active HTTP/WebSocket servers before exiting.

---

### 2.6 Usability, Design & Accessibility
- **Responsive Layout**:
  - Fully responsive web layout supporting mobile, tablet, and desktop viewports with collapsible navigation sidebars and sliding sheet drawers.
- **Theme Support**:
  - Dual-mode support for Light and Dark themes driven by persistent CSS design tokens and `ThemeProvider`.
- **Accessible UI Primitives**:
  - Component library built on accessible Radix UI primitives with full keyboard navigation and ARIA attributes.
- **Feedback & Confirmation Modals**:
  - Destructive operations (dropping courses, rejecting grade submissions, account deactivations) require explicit modal confirmation.
  - Asynchronous operations communicate status via `Sonner` toast notifications.

---

## 3. Database Schema Reference

The system database (`university_grading`) comprises **36 domain tables**:

| Module | Tables | Purpose |
| :--- | :--- | :--- |
| **Authentication & RBAC** | `roles`, `role_permissions`, `users`, `refresh_tokens` | Identity, role authorization, credentials, and revocable sessions. |
| **Academic Structure** | `departments`, `programs`, `courses`, `program_courses`, `teachers`, `students` | Institutional taxonomy, faculty records, student profiles, and curricula. |
| **Calendar & Registration** | `academic_years`, `semesters`, `registration_types`, `registration_periods`, `registration_period_types`, `semester_registrations` | Academic scheduling, registration periods, cafe status, and enrollments. |
| **Courses & Deliveries** | `course_offerings`, `course_enrollments` | Section offerings, teacher assignments, room schedules, and student rosters. |
| **Assessments & Grading** | `department_assessment_templates`, `assessments`, `assessment_scores`, `grade_scales`, `grade_scale_entries`, `final_grades`, `grade_submissions`, `grade_submission_reviews` | Assessment definitions, mark books, grade scales, submissions, and approval reviews. |
| **Withdrawals & Clearance** | `withdrawal_reason_categories`, `withdrawal_requests`, `withdrawal_clearances` | Withdrawal requests, reason taxonomies, and 4-office clearance records. |
| **Grievances & Complaints** | `complaints` | Student academic grievances, status transitions, and faculty responses. |
| **Governance & Policies** | `university_settings`, `academic_policies`, `policy_excluded_courses` | Singleton university metadata, grading thresholds, and course exclusions. |
| **Audit & Communication** | `audit_logs`, `notifications`, `announcements` | Immutable audit trail, in-app notifications, and targeted broadcasts. |

---

## 4. Real-Time WebSocket Event Architecture

The system coordinates real-time synchronization between clients via WebSocket (`/ws`). Any service records events in the transactional outbox (`outbox_events`); its relay streams them to Kafka, and notification-service consumes them and delivers them to connected clients through the gateway:

| Broadcast Event | Trigger Condition | Intended Client Reaction |
| :--- | :--- | :--- |
| `PERIOD_CHANGED` | Registration period created, modified, toggled, or deleted. | Admin & Student registration pages re-fetch active windows. |
| `REGISTRATION_CHANGED` | Student submits, cancels, or admin approves/rejects registration. | Live update of student registration table and admin approval queue. |
| `OFFERING_UPDATED` | Offering details change or grade submission status advances. | Teacher dashboard, enter mark page, and dept approval queue refresh. |
| `GRADE_SUBMISSION_UPDATED` | Teacher submits grades for review. | Department Head badge count updates; approval row reflects status. |
| `SCORES_UPDATED` / `GRADE_UPDATED` | Teacher saves continuous assessment marks. | Student assessment marks view and teacher gradebook sync live. |
| `TRANSCRIPT_UPDATED` | Final grades published officially by Registrar. | Student report page and transcript PDF data refresh automatically. |
| `WITHDRAWAL_CHANGED` | Withdrawal submitted, clearance updated, approved, or rejected. | Admin withdrawal table and student status view update immediately. |
| `COMPLAINT_CREATED` / `UPDATED` | Student files complaint or staff member resolves it. | Teacher, Dept Head, and Student complaint tables synchronize. |
| `AUDIT_LOG_CREATED` | Any auditable system operation completes. | Admin Audit Trail live event stream prepends new log entry. |
| `COURSE_CREATED` / `UPDATED` / `DELETED` | Department/admin edits the course catalog. | Course dropdowns and department course lists refresh. |
| `USER_UPDATED` / `DELETED` | User details, status, or role profile modified. | User administration tables update in real time. |
| `GRADING_POLICY_UPDATED` | Grading scale or academic policy modified by admin. | Lookups cache invalidates; calculations adopt new policy rules. |

---

## 5. Getting Started & Installation

### Prerequisites
- **With Docker (recommended, see step 4)**: Docker Engine with Docker Compose v2. Nothing else is needed; Node.js, PostgreSQL and nginx run in containers.
- **Without Docker (local development)**:
  - **Node.js**: `v20.x` or higher (the Docker images use `v24`)
  - **PostgreSQL**: `v14.x` – `v16.x` running on local port `5432`
  - **Package Manager**: `npm` (the server is an npm workspace: one `npm install` covers every service)
  - **Docker** is still needed for `npm run gateway`, which runs the nginx entry point

### 1. Database Setup
Ensure PostgreSQL is active and create the database:
```sql
CREATE DATABASE university_grading;
```

### 2. Backend Server Setup
Navigate to the `server` directory and configure environment variables:
```bash
cd server
npm install
```

Each service has its own `.env` (copy `.env.example` in each `server/services/<name>-service/`). Values a service does not set fall back to the optional `server/.env`, shown here:
```env
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=YOUR_POSTGRES_PASSWORD
DB_NAME=university_grading
DB_POOL_MAX=10                 # per service process (9 services share Postgres max_connections)

JWT_SECRET=ugs_access_secret_production_key_2026
JWT_REFRESH_SECRET=ugs_refresh_secret_production_key_2026
JWT_EXPIRES_IN=900
JWT_REFRESH_EXPIRES_IN=604800

CORS_ORIGIN=http://localhost:5173

# Service-to-service secret (required in production)
INTERNAL_API_KEY=change_me_to_a_long_random_string

# Optional overrides, per service: <NAME>_SERVICE_PORT / <NAME>_SERVICE_URL
# e.g. GRADING_SERVICE_PORT=5004, GRADING_SERVICE_URL=http://grading:5004
```

Run database migrations and seed the initial administrator:
```bash
npm run migrate    # Runs each service's migrations in dependency order
npm run seed       # Seeds roles, permissions, and the administrator account (AEHJSS)
```

> **Upgrading a database created by the monolith?** Its tables already exist, so run
> `npm run migrate:baseline` once, then `npm run migrate`. The baseline records the monolith's
> migrations (001-015) as applied without running them; `migrate` then applies only the newer ones.

Migrations also install the reference data a new system needs:
- **Default grading scale** (grading-service `016`): A = 90-100 (4.0) down to F = 0-49.99. It is installed only when no scale is active, so a scale an admin already saved is kept. Change it on the Grading Policies page.
- **Withdrawal reason categories** (withdrawal-service `016`): personal or family, financial, medical, academic, work or employment, relocation or transfer, other. Existing categories are left untouched.

Start Kafka (event streaming) and Redis (cache). Services run without them: events wait in the outbox until Kafka is available, and reads go to PostgreSQL while Redis is missing:
```bash
docker compose up -d kafka redis   # from the repository root; Kafka at 127.0.0.1:9094 (KAFKA_BROKERS), Redis at 127.0.0.1:6381 (REDIS_URL)
```

Start the backend:
```bash
npm run dev        # Starts all 9 services (5001-5009) + the api-gateway Node app (4000), restarting on change
npm start          # Same, without file watching
```

Start nginx, the public entry point of the API gateway (needs Docker; runs on the host network with `server/api-gateway/upstream.local.conf`):
```bash
npm run gateway    # http://localhost:5000
```

Run or migrate a single service:
```bash
npm run dev -w @ugs/grading-service
npm run migrate -w @ugs/grading-service
```

Check the gateway and every service with `curl http://localhost:5000/health`.

### 3. Frontend Client Setup
In a separate terminal, navigate to the `client` directory:
```bash
cd client
npm install
```

Start the Vite development server:
```bash
npm run dev        # Starts client on http://localhost:5173
```

### 4. Run Everything with Docker (recommended)
Every microservice, the api-gateway and the client has its own `Dockerfile`, `.dockerignore` and `.env`. The api-gateway folder also has `Dockerfile.nginx` for its nginx entry point.
The root `docker-compose.yml` runs the whole system together with PostgreSQL.

```bash
# 1. Configuration (skip any file that already exists)
cp .env.example .env                                  # Postgres credentials + host ports
for d in server/services/*-service server/api-gateway client; do
  [ -f "$d/.env" ] || cp "$d/.env.example" "$d/.env"
done
# Use the same JWT_SECRET, JWT_REFRESH_SECRET and INTERNAL_API_KEY in every service .env

# 2. Build and start (each service applies its own migrations on start, in dependency order)
docker compose up -d --build

# 3. First run only: create the administrator account
docker compose exec grading-service npm run seed
```

| URL | What |
| :--- | :--- |
| http://localhost:8080 | React client (nginx; proxies `/api` and `/ws` to the API gateway) |
| http://localhost:5000/health | API gateway (nginx → Node app) + health of every service |
| `localhost:5433` | PostgreSQL (for psql / GUI tools) |
| `localhost:9094` | Apache Kafka (for Kafka tools, or services run locally with `npm run dev`) |
| `localhost:6381` | Redis cache (`redis-cli -p 6381`) |

Useful commands:
```bash
docker compose ps                                   # status + health of every container
docker compose logs -f grading-service              # follow one service
docker compose up -d --build report-service         # rebuild + redeploy one service only
docker compose down                                 # stop (data stays in the pgdata volume)
```

How the containers are configured:
- **Build context**: each image is built from its own folder. `server/shared` (and `server/seed` for grading-service) is added as a named build context, and `.env` files are never copied into images.
- **Configuration**: Compose loads each folder's `.env` through `env_file`. It then overrides the values that differ inside Docker: `DATABASE_URL` points at the `postgres` container, `*_SERVICE_URL` at the service containers, and `NODE_ENV=production`.
- **Startup order**: a service starts only after the services that own the tables it references are healthy. identity → academic → registration / grading / complaint → withdrawal, and report-service last. The api-gateway app waits for all nine; its nginx waits for the app.
- **HTTPS**: the stack is served over HTTP, so `COOKIE_SECURE=false` is set in the root `.env`. Set it to `true` behind HTTPS.

---

## 6. Seed Accounts & Credentials

The database seed script initializes the primary Administrator account. Subsequent departmental heads, teachers, and students are provisioned directly through the application's Account Provisioning interfaces.

| Role | Username | Identifier | Default Password | Permissions & Notes |
| :--- | :--- | :--- | :--- | :--- |
| **System Administrator** | `AEHJSS` | `usr_0001` | `AEHJSS36` | Full system governance, policies, calendar, approvals, audit trail. |

---

## 7. System Limitations

While the platform provides comprehensive coverage across the academic lifecycle, the following system limitations and architectural boundaries reflect the current implementation:

### 7.1 SMS Gateway Integration for Account Provisioning
- **Current Limitation**: When new student, teacher, or staff accounts are provisioned via the administrative or departmental provisioning interfaces, the user's mobile phone number is collected and stored in the database (`users.phone VARCHAR(30)`), and cryptographically randomized temporary credentials are generated (`generateTemporaryPassword()`). However, **the system does not currently feature an automated SMS gateway integration** (e.g., Ethio Telecom SMS API, Twilio, or local telecom aggregators).
- **Operational Impact**:
  - The system cannot automatically send SMS text messages containing initial usernames, temporary passwords, or password reset tokens directly to users' mobile phones upon creation.
  - Credential distribution must be handled operationally through alternative channels:
    1. Administrators and Department Heads copy credentials directly from the user creation confirmation modal/dialog via the built-in copy action.
    2. Batch-provisioned accounts are exported to password-protected CSV or Excel rosters for physical or institutional distribution.
    3. Users must be manually notified to log in and change their password on their first session (`must_change_password = true`).
- **Recommended Architectural Enhancement**: For future integration, an SMS adapter should be added to notification-service (`server/services/notification-service/services/notificationService.js`) and triggered from identity-service's account-creation workflow (`server/services/identity-service/services/userService.js`, `createUser`), for example over the event bus, with environment variables configuring telecom API endpoints and SMS sender IDs.

### 7.2 Transactional Email Gateway (SMTP)
- User institutional email addresses (`users.email`) are validated and stored for identification, communication, and lookup. However, direct outbound transactional SMTP dispatch (e.g., automated email notifications for grade publishing, account provisioning, or complaint responses) is not currently wired to an external mail relay; notifications are managed through the centralized in-app real-time notification center and WebSocket feeds.

### 7.3 Financial & Fee Payment Reconciliation
- Semester registrations record dining status (`cafe` vs `non_cafe`) and academic program types (`regular`, `extension`, `weekend`), and compute fee eligibility. However, direct online banking API integrations (e.g., Telebirr, CBE Birr) are not implemented. Payment verification and clearance occur administratively during the registrar's registration review rather than through automated webhook payment reconciliation.

### 7.4 Client Platform Delivery
- The client application is built as a responsive Single-Page Web Application (SPA) optimized for desktop, tablet, and mobile web browsers. Native mobile binary packages (Android APK or iOS IPA) are not currently provided.

---

## 8. License & Intellectual Property

Developed for **Kotebe University of Education (KUE)**. All rights reserved.

