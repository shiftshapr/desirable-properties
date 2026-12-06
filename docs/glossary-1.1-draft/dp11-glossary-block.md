## Glossary

**AR/Spatial example**: A spatial annotation displays a confidence halo or tiered color that maps to the same uncertainty scale, with an interaction affordance to open provenance and dispute status.

**Attributable**: Each action can be traced to the AI system and to the people who deploy and govern it (Section 5.2).

**Bounded**: The AI works within visible, enforceable limits on its capabilities, authority, data access, and actions (Sections 5.1 and 5.14).

**Confidence**: Numeric or tiered. *See also:* Confidence collapse.

**Confidence collapse**: Low confidence combined with high-stakes context. *See also:* Confidence.

**Contestable**: Participants can question, restrict, appeal, correct, or stop the AI (Sections 5.4 and 5.13.3).

**Data access**: Sources (local, user-provided, external APIs) and constraints.

**Dependency chain**: Which agents, sources, or prior outputs influenced the result.

**Detection need**: Influence-chain tracing, circular citation detection, and confidence propagation rules.

**Event logs**: Structured records of prompts, outputs, actions, tool calls, and decisions.

**Extended case (cascade)**: Agent A summarizes a claim with low confidence.

**Feedbackrefs**: Links to DP18 feedback objects.

**Forkability**: Communities can modify, replace, or leave with their accumulated context intact (DP7, DP20).

**Identity**: Agent id, deployer, version, and upstream lineage (the base models and training datasets the agent derives from), so that a defect found later can be traced to affected agents and trigger review.

**Objectref**: Content/claim identifier.

**Policy violations**: Outputs that breach defined governance rules.

**Provenance**: Sources, citations, and dependency chains.

**Rate limits**: Frequency and volume constraints.

**Repeated feedback signals**: Multiple negative or high-severity feedback events (DP18).

**Reputation signals**: Aggregate scores, annotations, and flags derived from feedback.

**Text example**: A response includes calibrated uncertainty with sources and confidence intervals.

**Timestamp**: Creation time.

**Tools**: Enumerated tool access with permissions (read/write/execute).

**Transformation history**: Whether the output was quoted, summarized, translated, inferred, or aggregated.

**Uncertainty notes**: What remains unknown, contested, or unresolved.

**Voice example**: The same response must include explicit uncertainty language (e.g., "with moderate confidence based on X and Y sources") and offer a prompt to hear sources or escalate.
