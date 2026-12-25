# Data Center Cooling — Architecture & Decision Log

A living document. Each stage adds a section and any Architecture Decision Records (ADRs).

## Layering

`presentation → application → data access → database`. **Dependencies point downward only** — enforced by
`backend/test/layering.test.ts`, which fails if an inner layer imports Express or presentation. The MQTT
subscriber stays in presentation. Repositories, the reading cache, and the MQTT adapter stay behind interfaces.

## Weeks 3–5 (summary)

Creational (ADR-003), structural wrappers (ADR-004), behavioural delegation (ADR-005). Persistence and CAP
are in ADR-000. The deployable shape is in ADR-002. See the ADR index below.

## Current decisions

- **Creational.** `PredictionService.createPredictor()` picks the temperature model from `PREDICTION_MODEL`.
  `ReportBuilder` refuses an incomplete report. `MqttConnectionManager` is one shared connection, injected
  into `EdgeService`. `TimedPredictionModel` records whether a forecast finished within 1 second.
- **Structural.** `MqttLibraryAdapter` takes the MQTT client and exposes `Publisher`. `ReadingPipelineFacade`
  is the only ingest door. `CachingReadingRepository` is a cache-aside proxy with a 3-second TTL.
  `RetryingPublisher` and `LoggingPublisher` stack around publish. `ReportGroup` and `ReportLeaf` share
  `summarize()` and `itemCount()`, including nested temperature min, max, and average.
- **Behavioural.** `ANOMALY_STRATEGY` selects threshold or model detection. A saved alert fans out through
  `AlertObserver`. Threshold changes are `UpdateThresholdCommand` with undo. Alert status moves
  `raised → acknowledged → resolved`. The edge connection moves `online → offline → replaying`. JSON and
  text reports share load and summarize, and differ only in render.

### ADR-000 — Persistence and CAP chosen per data type

**Status:** Accepted.

**Context.** Readings must keep arriving when the cloud link is down. Thresholds and user accounts must not
silently diverge. One database product cannot express both preferences.

**Decision.** Store readings in a local edge buffer first, then in the central store. Prefer availability for
readings and alerts: keep buffering during an outage, and ignore a repeated reading id on replay. Prefer
consistency for thresholds and users: a change is saved only when storage confirms it. SQLite is the current
store behind repository interfaces. PostgreSQL can replace the central store in the composition root.

**Consequences.**
- *Positive:* a cloud or broker outage does not drop samples. Duplicate replay does not create a second row.
- *Negative:* the edge buffer and the cloud store can differ until replay finishes. That staleness is accepted
  for readings.
- *Cache note:* the reading proxy is in-process and expires after a few seconds. Once several backend copies
  run, that cache must move to a shared store or stay short-lived.

**Alternatives considered.** One strongly consistent store for every write (rejected — a link failure would
stop collection). An always-shared cache now (rejected — extra infrastructure before more than one backend
copy exists).

### ADR-001 — Layered architecture; dependencies point downward only

**Status:** Accepted.

**Context.** The codebase needs clear boundaries so HTTP, MQTT, prediction, and storage can change separately.

**Decision.** Presentation calls application. Application calls repository interfaces. Data access and the
database implement those interfaces. A fitness test fails the build on an upward or framework import in an
inner layer.

**Consequences.**
- *Positive:* application code is unit-testable without Express or SQLite. Routes stay thin.
- *Negative:* a feature touches more than one folder. Accepted — the boundary is what keeps the swap of
  storage and models in one place.

**Alternatives considered.** Fat controllers that call SQLite directly (rejected — every route would repeat
the pipeline and the storage details).

### ADR-002 — Modular monolith with a staged path to services

**Status:** Accepted.

**Context.** The system has six modules, but the team is small. Splitting them into services now would add
network and deployment cost before the seams are proven.

**Decision.** Ship one backend process with module folders: monitoring, prediction, anomaly detection,
recommendation, alert, and reporting. Edge and dashboard stay separate processes. MQTT is the only network
boundary today. Extract a service later only when one module has its own scaling or failure needs.

**Consequences.**
- *Positive:* one deployable, one composition root, low operational cost.
- *Negative:* a failure in one module can take the API down. Module boundaries have to stay clean so a later
  split does not require a rewrite.

**Alternatives considered.** Microservices now (rejected — the call path is still one pipeline). One
unstructured app (rejected — the modules already have different owners and change rates).

### ADR-003 — Create shared objects in one place

**Status:** Accepted.

**Context.** The temperature model, the report, and the MQTT connection must be created consistently. Hidden
construction makes tests and config changes harder.

**Decision.** The composition root builds collaborators and injects them. Prediction uses Factory Method.
Reports use Builder. The MQTT connection is one shared instance, created once and passed into `EdgeService`,
not fetched from arbitrary call sites.

**Consequences.**
- *Positive:* `PREDICTION_MODEL` is the only line that selects the forecast model. Tests can pass a fake
  publisher and a fake buffer.
- *Negative:* the MQTT manager is still a shared instance. Call sites must receive it by injection so it does
  not become hidden global state.

**Alternatives considered.** `new` the model inside the prediction service (rejected — adding a model would
edit that service). A fresh MQTT connection per publish (rejected — live send and replay would not share one
session).

### ADR-004 — Wrappers preserve the wrapped interface

**Status:** Accepted.

**Context.** Caching, retry, logging, and the MQTT library all sit around existing collaborators.

**Decision.** Adapter changes the MQTT client into `Publisher`. Proxy and Decorator keep `ReadingRepository`
and `Publisher`. Facade offers one `ingest()` over monitoring, prediction, anomaly detection, recommendation,
and alerts. Wrapping happens in the composition root or the edge startup, not inside callers.

**Consequences.**
- *Positive:* `EdgeService` and the HTTP route do not change when retry, logging, or the cache is added.
  Each wrapper is tested on its own.
- *Negative:* an extra hop when tracing a call. All wrapping stays in the composition root and `edge/src/main.ts`.

**Alternatives considered.** Edit `EdgeService` to retry and log (rejected — those concerns would mix with
store-and-forward). Skip the facade and let REST and MQTT call the five modules themselves (rejected — the
order would drift).

### ADR-005 — Replace conditionals with delegated behaviour

**Status:** Accepted.

**Context.** Anomaly detection, alert lifecycle, edge connection, report format, and threshold changes are
all points that will grow. Encoding them as `if` ladders reopens the same classes on every change.

**Decision.** Inject behaviour instead of branching on it. Anomaly detection uses Strategy. Alerts and the
edge connection use State. Alert reactions use Observer. Threshold changes use Command with undo. Report
generation uses Template Method: load, summarize, then render. JSON and text override only render.

**Consequences.**
- *Positive:* a new detector, state, observer, or report format is a new class. Illegal alert and connection
  moves throw. A mistaken threshold can be undone without moving an alert backward.
- *Negative:* more small classes. A reader follows a delegation to find the behaviour. Accepted — each class
  has one job.
- *Undo note:* acknowledge is not a command. Undoing it would return an alert to `raised`, which the state
  machine does not allow. Undo applies to threshold changes only.

**Alternatives considered.** Keep status checks inside `AlertService` and `EdgeService` (rejected — every new
state edits those classes). A rules engine (rejected — the lifecycles are short and explicit).

## Cumulative ADR index

- **ADR-000** Persistence and CAP chosen per data type.
- **ADR-001** Layered architecture; dependencies downward only.
- **ADR-002** Modular monolith with a staged path to services.
- **ADR-003** Create shared objects in one place.
- **ADR-004** Wrappers preserve the wrapped interface.
- **ADR-005** Replace conditionals with delegated behaviour.
