# DP7 – Simplicity and Interoperability

*The Meta-Layer is designed to reduce friction, not add it – prioritizing clarity, composability, and seamless interaction across domains.*

![Illustration for Desirable Property DP7: Simplicity and Interoperability](/content/local/assets/dp/DP7.webp)

<!-- dp-local-version: 1.0 | standardized: 2026-07-27 -->
<!-- govhub-sync: ml=ML-Draft-014 revision=05 submission=09b9e4f2-4072-4b03-9062-56f258268d0b hash=f8b84b5a17854cbb synced=2027-01-01T06:40:31Z -->

---

## 1. Purpose of This Chapter

This chapter articulates Desirable Property 7 (DP7) as the condition under which participants, communities, and systems can move across tools, environments, and contexts without losing identity, history, value, or agency.

Interoperability in the Meta-Layer is not a feature of APIs. It is the condition under which power cannot be quietly re-centralized through infrastructure, interfaces, or economic gravity.

This includes the ability for new tools, services, and technologies to plug into the Meta-Layer through shared interfaces without prior permission, provided they conform to governance rules, security constraints, and boundary conditions.

DP7 ensures that governance (DP3), incentives (DP9), ownership (DP20), and commerce (DP6) remain continuous across boundaries rather than collapsing into platform-specific silos.

If DP7 is weak, predictable failures are not accidental but structural: re-centralization through convenience, lock-in through partial openness, stranded value, degraded identity, and governance that cannot extend beyond a single interface.

DP7 defines the minimum conditions under which the Meta-Layer functions as a shared system rather than a collection of connected but incompatible domains.

**Anchor Principle:** Open to participation, bounded by policy. Any system may join, but no system may bypass the rules that preserve safety, trust, and collective integrity.

Interoperability is the primary boundary where power is contested in the Meta-Layer. Systems that appear interoperable locally but degrade meaning, enforceability, or usability across boundaries will systematically re-centralize control.

---

## 2. Problem Statement

In today's web, systems are technically connected but structurally discontinuous.

Participants encounter:

- identities that can be exported but lose reputation, trust, or verification context
- data that can be downloaded but cannot be meaningfully re-imported
- value that can move but becomes illiquid, discounted, or restricted
- governance rules that do not carry enforcement into new environments

This produces recurring failures:

- switching systems resets social and economic position
- contributions lose meaning outside their original context
- communities cannot extend norms or coordination across tools
- "open" ecosystems still trap participants through semantic or economic loss

These failures are structural. Interoperability is often reduced to data transfer rather than continuity of meaning, enforceability, legitimacy, and coordinated participation across systems.

DP7 reframes interoperability as continuity under movement and participation. Not just that things move, but that they remain valid, trusted, and usable after they move, and that new systems can enter and participate without breaking that continuity.

---

## 3. Threats and Failure Modes

### 3.1 Interoperability theater
Systems simulate openness while preserving control.

**Example:** Data export tools provide raw files without structure, signatures, or compatibility, making reuse impractical.

**Why this matters:** Nominal interoperability without usability reinforces lock-in.

### 3.2 Semantic collapse
Objects move but lose meaning.

**Example:** Reputation exports as a number but loses trust graph context, rendering it unusable.

**Why this matters:** Meaning, not data, determines continuity.

### 3.3 Governance discontinuity
Rules travel without enforcement.

**Example:** A community charter exports but cannot bind behavior in a new environment.

**Why this matters:** Governance without execution becomes symbolic.

### 3.4 Economic degradation
Value moves but loses utility or legitimacy.

**Example:** Assets transfer but cannot be used, traded, or redeemed equivalently.

**Why this matters:** Portability without usability is economic lock-in by another name.

### 3.5 Asymmetric interoperability
Systems favor inbound over outbound movement.

**Example:** Easy onboarding from other platforms, but restricted or degraded export.

**Why this matters:** Asymmetry preserves centralization under the appearance of openness.

### 3.6 Protocol and standards capture
Dominant actors influence interoperability standards.

**Example:** Standards evolve in ways that favor incumbent implementations.

**Why this matters:** Interoperability can become a mechanism of control rather than liberation.

### 3.7 Bridge and translation attack surfaces
Cross-system connectors introduce risk.

**Example:** Cross-system bridges become vectors for fraud, duplication, or corruption of assets and identity.

**Why this matters:** Interoperability expands the attack surface of the system.

### 3.8 Privacy leakage through portability
Data movement exposes unintended information.

**Example:** Exported data reveals relationships or behavior not intended for new contexts.

**Why this matters:** Continuity must not violate data sovereignty (DP4).

### 3.9 Re-centralization through aggregation layers
Intermediaries regain control over open systems.

**Example:** Wallets, indexes, or identity providers become gatekeepers of interoperability.

**Why this matters:** Interoperability without anti-capture design re-centralizes power.

### 3.10 Injection risk and extension ecosystem spam
Pluggable systems introduce code injection, privilege abuse, and discovery flooding risks.

**Example:** Malicious overlays request excessive permissions, spoof trusted interfaces, or exfiltrate data; low-quality or duplicate apps flood discovery surfaces to capture attention.

**Why this matters:** Openness without containment and fair discovery degrades safety and usability, turning interoperability into an attack surface.

### 3.11 Closed or permissioned extension ecosystems
Systems restrict which technologies can integrate despite claiming openness.

**Example:** Platforms provide SDKs but require approval, ranking control, or distribution gatekeeping that limits who can participate.

**Why this matters:** Interoperability without permissionless participation reintroduces centralized control through integration policy rather than infrastructure.

---

## 4. Core Principle

Interoperability in the Meta-Layer means that identity, data, value, governance, and participation can move across systems without losing integrity, meaning, enforceability, or legitimacy.

It is not sufficient for objects to move. They must remain:

- interpretable within new contexts
- verifiable against their origin
- enforceable under governance rules
- usable in economic and social systems

**Example:** A participant moves to a new environment and retains not only identity and history, but the ability to exercise governance rights, receive recognition for contributions, and use their assets without degradation.

**What this feels like:** Switching systems does not mean starting over, nor does it mean accepting a degraded version of prior participation.

Interoperability has two goals that should not be confused. Portability lets identity, data, reputation, and value move from one system to another. Interaction lets systems work with one another directly while nothing moves: an agent keeps its own identity and still discovers and uses agents or services on other platforms. DP7 requires both.

---

## 5. Primary Mechanisms and Structural Conditions

### 5.1 Open schemas and standards

Schemas are not neutral technical artifacts. They define what can be expressed, preserved, and validated across systems.

DP7 requires schemas to be publicly defined, evolvable, and resistant to capture. Systems must be able to extend schemas without breaking compatibility or consolidating control.

A failure mode is schema capture, where standards evolve to favor specific implementations, creating hidden lock-in despite nominal openness.

A minimal interoperability baseline keeps simplicity in view. Shared interfaces build on HTTP, existing web infrastructure, and established standards, with core capabilities separated from optional extensions. A practical test of simplicity is how much additional work two independently built systems need before they can interoperate at the baseline: the less, the better.

Standards-setting should include meaningful Global South participation in the decisions that create technical dependencies. Plural needs should shape the specification from the outset, rather than be treated only as localization after corporate defaults have been settled.

### 5.2 Version negotiation

As systems evolve, differences in schema versions and capabilities are inevitable. Interoperability must account for this without breaking continuity.

DP7 requires explicit version negotiation mechanisms that allow systems to detect compatibility, fall back gracefully, and signal limitations.

A failure mode is silent incompatibility, where objects appear valid but behave incorrectly due to version mismatch.

Agents add a new form of negotiation. Two agents can exchange capability descriptions and agree, at the moment of interaction, which protocol, interface, data format, and security requirements to use, whether a structured API, message exchange, or another method both support, within the security and authorization boundaries each side sets. For example, a personal agent discovers a service run by another organization, reads its capability description, verifies its identity, obtains the authorization it needs, agrees how to communicate, and interacts with it directly, without a shared central platform.

### 5.3 Data minimization in portability

Not all data should move across systems. Interoperability must balance continuity with privacy and relevance.

DP7 requires that only necessary data be transferred, with explicit controls for redaction and minimization (DP4).

A failure mode is over-export, where unnecessary data is transferred, increasing exposure and risk without improving usability.

### 5.4 Portable reputation and credentials

Reputation and credentials are only meaningful within their context. Moving them without context creates false signals or exploitation opportunities.

DP7 requires that reputation objects include sufficient context such as source, method, and scope to remain interpretable.

A failure mode is reputation flattening, where complex trust signals are reduced to simple scores that can be gamed or misused.

### 5.5 Cross-system governance mapping

Governance rules must translate across systems with clear expectations of enforcement.

DP7 requires explicit mapping between policy objects and enforcement environments, including where equivalence holds and where it does not.

A failure mode is governance drift, where rules appear consistent but are enforced differently depending on the system.

### 5.6 Economic portability

Value must remain usable, not just transferable. Economic objects must retain legitimacy across systems.

DP7 requires that transferred value preserves its functional properties, including redeemability, liquidity, and constraints (DP6).

A failure mode is value degradation, where assets lose usability or trust when moved.

### 5.7 Identity continuity

Identity is the anchor for all other portable objects. Without continuity, interoperability collapses into impersonation or reset.

DP7 requires consistent, verifiable identity across systems, with protections against duplication and spoofing (DP1).

A failure mode is identity fragmentation, where participants appear as different entities across systems, losing continuity of rights and responsibilities.

Identity continuity is not trust, and trust is not authorization. Verifying that an agent is the same entity across services does not tell any of them what it may do. Each service decides authorization for itself, and permissions or governance policies granted in one system are never assumed to carry into another; they travel only as explicit, verifiable grants that the receiving system chooses to honor.

### 5.8 Anti-capture interop design

Interoperability systems must be designed to resist re-centralization through aggregation or coordination layers.

DP7 requires mechanisms that distribute control over indexes, relays, and discovery systems.

A failure mode is aggregation capture, where intermediaries become de facto gatekeepers of movement.

### 5.9 Privacy-preserving interoperability

Interoperability must not expose participants to unintended data leakage or correlation.

DP7 requires privacy-preserving mechanisms such as selective disclosure, anonymization, and context-aware data handling (DP4).

A failure mode is the linkage attack, where cross-system data enables reconstruction of sensitive information.

### 5.10 Graceful degradation

Not all systems will fully support all features. Interoperability must handle partial compatibility explicitly.

DP7 requires systems to preserve core meaning and signal any degradation in functionality, guarantees, or enforcement.

A failure mode is silent degradation, where participants believe continuity exists but critical properties have been lost.

---

## 6. Governance, Accountability, and Agency Surfaces

Interoperability is not neutral infrastructure. It encodes decisions about what persists, what degrades, and who controls movement.

Without explicit governance surfaces, interoperability becomes a mechanism of extraction or control, where participants can move data but not meaning, value, or rights.

DP7 requires that cross-system movement be visible, contestable, and governed at the moment of transfer.

Participants must be able to:

- initiate export/import of core objects (identity, credentials, receipts, balances) with clear previews of what will change
- see how objects will be transformed (schema mapping, lossiness, policy constraints) before committing
- control permissions during transfer, including redaction, minimization, and revocation (DP4, DP2)
- verify integrity of received objects (signatures, lineage, timestamps) and reject degraded or untrusted imports (DP15)
- access dispute pathways when a transfer results in loss, misrepresentation, or policy violation

Communities must be able to:

- define interoperability policies for their zones (what can enter/leave, required attestations, risk tiers)
- attach executable constraints to imports (e.g., quarantine, limited privileges, probation periods) (DP12, DP13)
- audit aggregate interop flows for capture, leakage, and harm without exposing individual participants
- evolve interop rules with memory of incidents, reversals, and outcomes (DP12 governance loops)

Without these surfaces, interoperability becomes performative: objects move, but participants lose control and systems quietly re-centralize.

**Example:** A community allows import of reputation from another network only with attested receipts and places imported identities in a probation state with reduced privileges until local activity establishes trust.

---

## 7. Incentives and Power Analysis

Interoperability is where platform power is defended or broken.

Dominant actors tend to support inbound interoperability (ingest users/data) while restricting outbound portability (export of value, reputation, and history). This creates asymmetric openness that preserves control.

DP7 requires incentive legibility around interop:

- how APIs, SDKs, and terms of service shape inbound vs. outbound flows
- how ranking, discovery, and monetization favor native over imported content
- how fees or friction are applied to export vs. import paths

**Common patterns to surface and constrain:**

- **Fake export:** Data can be downloaded but loses structure, signatures, or context needed for reuse.
- **Rate-limited exit:** Export is throttled or degraded compared to import pathways.
- **Semantic loss:** Reputation or credentials export without the trust graph or scoring model that gives them meaning.
- **Bridge tolls:** Cross-system transfers incur hidden fees or spreads that discourage movement.
- **Aggregator capture:** Indexing or wallet layers re-centralize control over "open" ecosystems.

DP7 therefore expects:

- symmetric capabilities for import and export where feasible
- disclosure of material asymmetries and fees
- community ability to demote or penalize systems that degrade outbound portability
- fair discovery and anti-spam mechanisms for pluggable tools (rate limits, probation states, reputation-weighted surfacing)
- transparent policies for SDKs and extensions that bind incentives to compliant behavior (DP9)

When incentives favor staying, ecosystems centralize. When incentives favor honest movement, ecosystems compose.

---

## 8. Community Signals Informing DP7

Across ecosystems, recurring signals indicate interop failure at scale:

- frustration with "export" tools that do not preserve meaning or usability
- loss of reputation or trust when moving between platforms
- inability to carry subscriptions, balances, or purchase history across tools
- skepticism toward "open ecosystems" that still gate exit
- concern about data exposure and identity spoofing during transfers

These are not UX issues. They are structural breaks in continuity.

DP7 treats these signals as requirements for preserving meaning, not just moving bytes.

---

## 9. Evaluation Criteria

DP7 alignment cannot be assessed by inspecting an API surface. It must be evaluated by moving real objects across real boundaries and measuring what survives.

The following criteria are diagnostic rather than exhaustive. Each is written so that a negative answer identifies a specific structural defect rather than a general complaint.

### 9.1 Continuity of meaning

- After transfer, can objects still be interpreted without access to the origin system?
- Do identity, reputation, and credential objects retain the context that made them meaningful (source, method, scope)?
- Can a receiving system reconstruct lineage across multiple hops?

### 9.2 Symmetry of movement

- Is export as capable, fast, and complete as import?
- Are fees, rate limits, and friction comparable in both directions?
- Are material asymmetries disclosed at the point of decision rather than in terms of service?

### 9.3 Enforceability after transfer

- Do governance rules continue to bind behavior in the receiving environment, or do they degrade to advisory text?
- Are precedence rules declared when the origin and destination policies conflict?
- Can a community refuse or quarantine an import, or put it on probation, under its own policy?

### 9.4 Integrity and verifiability

- Are signatures, authorship, and timestamps preserved and checkable?
- Are broken lineage chains flagged as risk rather than treated as benign gaps?
- Can a participant reject a degraded import without losing the rest of their history?

### 9.5 Disclosure of loss

- Does the system state, before the transfer commits, what meaning will be lost and what guarantees will no longer apply?
- Is degradation signaled in the interface at decision time, not only in logs?
- Are transfers blocked or gated when degradation cannot be described?

### 9.6 Auditability

- Does every cross-system transfer produce a receipt naming what moved, how it was transformed, and who mediated it?
- Can aggregate interop flows be audited for capture and leakage without exposing individual participants?
- Are disputes, reversals, and postmortems linked back to the schema, policy, or bridge change that caused them?

### 9.7 Anti-capture posture

- Are indexes, relays, registries, and discovery surfaces controlled by more than one party?
- Can a competing implementation pass a public conformance suite without privileged access?
- Do discovery rankings resist paid or incumbent advantage for pluggable tools?

### 9.8 Participant experience of exit

- Can a non-technical participant leave with their identity, history, balances, and rights intact?
- How long does a complete exit take, and what is measurably lost?
- Is the exit path tested regularly, or only claimed?

**Why this matters:** Interoperability claims are cheap. These criteria convert the claim into an observable property of a specific transfer between two specific systems.

---

## 10. Implementation Patterns

These patterns translate DP7 into design moves that can be adopted incrementally. None of them require a global standards body, and each can be evaluated against the criteria above.

### 10.1 Public conformance suites

Publish versioned, executable test suites for every shared interface. Any implementation can run them, and results can be published as attestations. Conformance becomes evidence rather than assertion.

### 10.2 Object envelopes with declared intent

Wrap every portable object in an envelope carrying schema version, intended use, trust assumptions, consent scope, and signature. Receiving systems enforce constraints from the envelope rather than inferring them, so that purpose binding survives the crossing rather than resetting at it (DP4, DP12).

### 10.3 Lossiness manifests

Ship every mapping with a machine-readable statement of what is preserved, transformed, and dropped. Interfaces render the manifest as a plain-language preview before a transfer commits.

### 10.4 Receipt logs for transfers

Emit a signed receipt for every import and export, linked to the policy version applied and the mediating party (DP15). Receipts are queryable by the participant, the origin community, and the destination community.

Audit is proportional to risk. A receipt records what is needed to verify the transfer and no more, and access to it is limited to the parties named. Every transfer still produces a receipt, but for low-risk interactions the audit record may be aggregate or privacy-preserving, so that auditability does not become a way to correlate a participant's activity across platforms (DP4).

### 10.5 Probation tiers for new integrations

Admit third-party tools at reduced privilege and visibility, with containment tiers and rate limits enforcing the reduction rather than a review promise (DP13). Increase capability as audits pass and non-abusive usage accumulates. Demote automatically on policy violation, with a public receipt explaining why.

### 10.6 Bridge attestation and risk tiers

Treat bridges and translators as accountable actors with published operators, audit history, and risk tiers, bound to a responsible entity rather than operating as anonymous infrastructure (DP1). Apply circuit breakers, volume caps, and anomaly detection proportional to tier.

### 10.7 Dual-write migration windows

During schema evolution, write both old and new representations for a bounded period, with explicit deprecation dates and migration guidance. Historical continuity is preserved rather than reconstructed later.

### 10.8 Scheduled exit drills

Periodically perform and publish a full export-and-reimport of a representative account into an independent implementation. Report duration, failures, and losses. Untested exit paths are assumed broken.

### 10.9 Federated discovery with reputation weighting

Distribute indexing and discovery across multiple operators, weight surfacing by reputation and audit status, and rate-limit new entrants to resist flooding without gatekeeping participation. Discovery is an incentive surface, and concentration of it reproduces platform leverage under another name (DP9).

### 10.10 Degradation-aware interfaces

Standardize visual and textual signals for reduced guarantees, so participants encounter the same vocabulary of degradation across tools rather than per-platform euphemisms.

### 10.11 Shared overlay trays and navigation panels

An open tray interface can let assistants, wallets, chat tools, and other overlays coexist without competing for the same page space. Registration should declare a tool's name, role, permissions, and availability; claimed priority should not override the participant's choices about display, pinning, expansion, or ordering. Placement should remain adaptable across browsers, devices, and assistive technologies.

DP24, Section 7, calls this tray a shared launcher and sets the registration and coexistence rules for it. This section describes the pattern; DP24, Section 18, makes registering with a shared launcher a requirement for conforming clients.

Navigator User Interfaces provide a related pattern for shareable, remixable task and learning flows through a regular panel. Shared interface contracts should let plural tools and community-authored workflows coexist without imposing one navigation scheme. DP2 defines the participant's control over those choices.

### 10.12 Familiar storage and privacy choices

Familiar save and export interfaces should offer participant-selected storage destinations, including decentralized options such as IPFS. The interface should explain the chosen custody, retention, and retrieval arrangements; selecting a content-addressed destination does not by itself establish confidentiality or durable availability.

Privacy transport should be similarly usable across supported protocols. An interoperable interface should let participants retain VPNs or anonymity layers they already trust, with minimal configuration and explicit compatibility limits. A native routing option should not make external alternatives second-class or imply that routing alone keeps all data local and untracked.

### 10.13 Reference implementation example: PDP-Connect (PDPP)

This subsection is non-normative. PDP-Connect's Personal Data Portability Protocol (PDPP), including how it maps to consent, purpose, and minimization, is described in DP4, Section 5.13. The point that belongs to DP7 is how a system connects to a standard like it.

**Layering pattern:**

The interface contract under DP7, Section 12.9, separates the operations a system must expose (read scopes, grant permissions, expire access, produce receipts, revoke) from the connector that adapts those operations to a specific standard. PDPP is one connector target against that interface; another standard can be added as a second connector without changing what the system itself does.

---

## 11. Foresight and Failure Design

Interoperability systems must assume adversarial pressure, economic incentives for capture, and rapid evolution of tools and agents.

Failures rarely occur as isolated events. They emerge as gradual degradation of meaning, enforceability, and trust across system boundaries.

Common failure paths include:

- protocol capture, where standards evolve to favor dominant actors
- bridge exploits, where cross-system connectors become attack vectors
- impersonation and replay of identity or credential artifacts
- economic friction that discourages portability despite nominal support
- aggregation capture, where intermediaries regain control over movement

These failures compound over time. For example, minor semantic loss in early transfers reduces trust, which leads to reduced usage, which increases reliance on centralized intermediaries, accelerating re-centralization.

Cross-system environments introduce dynamic risks:

- divergence of rule interpretation across systems
- inconsistent enforcement depending on context
- loss of lineage or provenance during repeated transformations

DP7 therefore requires proactive safeguards:

- risk tiers and circuit breakers for high-risk interoperability pathways
- attestation and reputation systems for issuers and bridges
- anomaly detection for unusual transfer patterns (DP13)
- public postmortems linking failures to schema, policy, or bridge changes

Interoperability must detect not only discrete failures, but slow drift toward loss of meaning and control.

Failure is expected. Silent or irreversible failure is not.

---

## 12. Interoperability System Layer: Continuity, Translation, and Power

Interoperability requires more than shared formats. It requires a layer that preserves meaning, authority, and usability across boundaries where systems may have conflicting incentives.

### 12.1 Portable objects

All core system elements must be representable as portable, structured objects:

- identity objects (DP1)
- policy objects (DP12)
- incentive objects (DP9)
- ownership objects (DP20)
- transaction objects (DP6)

These objects must carry sufficient context to remain interpretable outside their origin.

They should also declare their intended use and trust assumptions so receiving systems can enforce appropriate constraints. Without declared intent, objects may be misapplied in contexts that invalidate their meaning.

### 12.2 Semantic translation and mapping

Systems must define how objects are interpreted across contexts:

- schema translation
- semantic alignment
- version compatibility

Mappings must explicitly declare where information is preserved, transformed, or lost.

They should include machine-readable diffs of meaning so downstream systems can reason about equivalence. Absent explicit mapping, silent reinterpretation becomes a primary vector for drift and exploitation.

### 12.3 Integrity and lineage preservation

Objects must retain:

- authorship
- timestamps
- signatures
- lineage and derivation history

Without this, imported objects cannot be trusted or verified.

Lineage should be queryable across hops to reconstruct full transformation chains. Breaks in lineage must be flagged as risk, not treated as benign gaps.

### 12.4 Permission and consent continuity

Access controls and consent conditions must persist across systems.

Participants must not lose control over their data or identity during transfer (DP4, DP2).

Consent scopes should be renegotiable at boundaries with clear previews of changes. Implicit expansion of scope during transfer must be disallowed or explicitly surfaced.

### 12.5 Interoperability receipts

All cross-system transfers generate verifiable records:

- what moved
- how it was transformed
- what constraints applied
- who mediated the transfer

These receipts enable audit and dispute resolution (DP15).

Receipts should be machine-verifiable and linkable to governance and commerce records. Missing or partial receipts must downgrade trust for the resulting state.

### 12.6 Conflict resolution under power asymmetry

Systems must define how conflicts are resolved when:

- governance rules differ
- economic conditions diverge
- trust models are incompatible

Conflict resolution is not neutral. It must be visible, contestable, and governed.

Resolution pathways should declare precedence rules and appeal mechanisms. Opaque arbitration at boundaries is a primary route to capture.

### 12.7 Loss and degradation signaling

All interoperability pathways must explicitly signal:

- what meaning is lost
- what functionality is degraded
- what guarantees no longer apply

This prevents silent failure of continuity.

Signals should be standardized and user-visible at decision time, not buried in logs. Systems that cannot signal degradation must restrict the transfer or require explicit override.

### 12.8 Interoperability memory

All transfers and mappings persist as a linked history:

- prior versions
- transformation paths
- disputes and reversals

This creates a system-level memory of how interoperability evolves over time.

Memory should support querying for systemic patterns such as drift or repeated loss. Without analysis over memory, issues recur undetected.

### 12.9 Composable participation via governed interfaces

The Meta-Layer must allow third-party tools, services, and extensions (e.g., smart tags, overlays, sidebars, core services) to plug into shared interfaces **without prior permission**, provided they conform to declared interfaces and governance constraints.

Conforming integrations must:

- declare permissions and data scopes up front
- bind to zone policies at runtime (DP12)
- operate within containment tiers and rate limits (DP13)
- provide signed artifacts and provenance (DP15)
- expose auditable behavior and event logs

Non-conforming integrations must be sandboxed, rate-limited, or blocked.

This enables openness to innovation while preventing unbounded execution and platform capture.

Interface contracts should be versioned and testable, with conformance suites available publicly. Discovery systems must incorporate reputation and probation to resist spam and gaming.

**Example (Composable Integration):** A third-party sidebar app plugs into a community zone. At install, it declares permissions (read annotations, write highlights) and data scopes. The zone's policy automatically constrains it: external network calls are limited, access to private threads is denied, and actions are rate-limited. The app runs in a sandbox and emits signed event logs. Initially, it appears in a probation tier with limited visibility. As it accumulates positive, non-abusive usage and passes audits, its privileges and discoverability increase. If it violates policy, it is throttled or quarantined with a public receipt explaining why.

#### 12.9.1 Agent interaction contracts

Interfaces should support visible, responsible, and semantically coherent interaction among independently operated agents, websites, and other services. A minimal interaction contract should specify exchange formats, observable traces, and distributed authentication, with the permissions and governance constraints already required here.

The scope includes non-page media, agents without a shared central host, and systems in physical or hybrid settings. Interoperability does not certify a physical system's safety; identity, authority, and containment must remain legible across the boundary.

---

## 13. Relationship to Other Desirable Properties

DP7 is the continuity layer across the Meta-Layer stack:

- DP3 ensures governance can evolve across systems rather than reset per platform
- DP4 constrains data movement and enforces minimization during transfer
- DP6 ensures commerce artifacts (transactions, balances, receipts) remain usable across contexts
- DP9 carries incentive history and attribution across tools without silo lock-in
- DP12 enables policy translation and enforcement across environments
- DP13 contains risks introduced by cross-system automation and agents
- DP15 provides verifiable provenance for imported objects
- DP17 sustains shared infrastructure required for interoperability
- DP20 preserves ownership and fork rights across environments

DP7 binds these properties into a coherent, cross-system reality.

---

## 14. Non-Goals and Explicit Boundaries

DP7 does not:

- require full compatibility between all systems or schemas
- mandate a single global standard or governing body
- eliminate competition among platforms or protocols
- force communities to accept all imports without policy

DP7 defines the conditions under which movement is legitimate, intelligible, and safe.

---

## 15. Minimum DP7 Alignment

A DP7-aligned system should, at minimum:

- support export of core objects with preserved structure, signatures, and lineage
- provide import pathways with explicit mapping, lossiness disclosure, and policy constraints
- maintain permission and consent continuity during transfers (DP2, DP4)
- generate interoperability receipts for all transfers (who, what, when, how transformed)
- offer dispute and rollback pathways for harmful or incorrect imports
- avoid material asymmetry between import and export without disclosure

Partial compliance that omits integrity, consent, or auditability should not be treated as alignment.

---

## 16. Open Questions and Future Work

Key open questions include:

- how to standardize semantics (reputation, credentials, governance roles) without flattening local meaning
- how to achieve Sybil resistance and anti-impersonation across interoperable identity systems (DP1)
- how to reconcile regulatory boundaries with cross-system value portability (DP6)
- how to design bridges that are both secure and usable without becoming choke points
- how to compensate shared infrastructure (indexes, relays) without enabling capture
- how to evolve schemas without breaking historical continuity (versioning and migration)

These questions sit at the boundary of protocol design, governance, and law.

---

## 17. Path Toward ML-RFC

Advancing DP7 toward ML-RFC requires:

- standardizing core object schemas (identity, policy, incentive, ownership, transaction)
- defining interoperability receipt formats and audit events
- building reference bridges and adapters with open security reviews
- piloting cross-system governance and commerce scenarios with real communities
- aligning with regulators on portability, custody, and liability boundaries

Progress should be demonstrated through live interop scenarios, not only specifications.

---

## 18. Closing Orientation

DP7 is the condition under which the Meta-Layer remains a network rather than reverting to a set of silos.

When interoperability is real, participants can move without losing meaning, value, or rights.

When it is simulated, ecosystems re-centralize behind APIs, bridges, and aggregators that quietly control movement.

Interoperability is not a feature. It is the boundary where power either remains distributed or collapses back into platforms.

---

## Glossary

**Asymmetric interoperability**: A failure where a system makes it easy to bring identity, data, or value in but slow, restricted, or degraded to take it out, for example by throttling export (rate-limited exit). *See also:* Interoperability.

**Bridge and translation attack surfaces**: The openings for attack created by the bridges and translators that connect systems, which can be exploited to commit fraud or to duplicate or corrupt assets and identities in transit.

**Bridge tolls**: Hidden fees or exchange spreads charged on transfers between systems, which make leaving costly and discourage movement.

**Closed or permissioned extension ecosystems**: A failure where a system claims to be open but controls who may build on it, through approval, ranking, or distribution gatekeeping.

**Economic degradation**: A failure where assets or value move to another system but can no longer be used, traded, or redeemed as they could at the source.

**Governance discontinuity**: A failure where a community's rules or charter move with it into another system but can no longer be enforced there.

**Injection risk and extension ecosystem spam**: A failure where open plug-in systems let malicious extensions inject code, take excessive permissions, or imitate trusted interfaces, and let low-quality or duplicate apps flood discovery.

**Interoperability**: The ability of identity, data, value, governance, and participation to move between systems, and of systems to work with one another directly, without losing integrity, meaning, enforceability, or legitimacy. *See also:* Asymmetric interoperability, Interoperability theater.

**Interoperability theater**: A failure where a system appears open, for example by offering data export, but what it lets out is too unstructured or unverifiable to reuse, so control stays with the system. *See also:* Interoperability.

**Privacy leakage through portability**: A failure where moving data to another system exposes information, such as relationships or behavior, that the participant did not mean to share there.

**Protocol and standards capture**: A failure where dominant actors steer interoperability standards so that they favor their own implementations and protect their position.

**Re-centralization through aggregation layers**: A failure where the layers that sit across open systems, such as wallets, indexes, or identity providers, become gatekeepers and take back control over what moves between them. Also called aggregation capture.

**Semantic collapse**: A failure where data, reputation, or credentials move to another system but arrive without the context that gave them meaning, such as a reputation score exported without its trust graph. Also called semantic loss.
