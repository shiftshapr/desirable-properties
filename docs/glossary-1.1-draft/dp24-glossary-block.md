## Glossary

**Advisory poisoning**: A compromised or captured source floods the federation with false advisories.

**Advisory weaponization**: A community issues false advisories to quarantine a competitor.

**Alert fatigue**: Degradation notices appear so often that participants ignore them.

**Anchor spoofing**: A host page controls the text that Meta-Layer annotations attach to.

**Assumption drift**: A declared threat model stops matching how the system is actually deployed.

**Certification capture**: A single reviewer becomes the gatekeeper for what counts as secure.

**Changing text**: Relative timestamps, counters, rotating content, experiments, and personalized or regional versions mean two participants at the same address may not see the same words.

**Client supply-chain and update compromise**: The Meta-Layer client itself – an extension, SDK, or embed script – is replaced by a malicious version through a hijacked publisher account, a poisoned dependency, or an automatic update.

**Content-borne instruction injection**: Text, images, or metadata on a page carry instructions aimed at AI agents operating in the Meta-Layer.

**Credential and session extraction**: A lower-trust execution context – the host page, a shared script, a compromised embed – reads tokens, keys, or session state that belong to the Meta-Layer.

**Downward harm**: The Meta-Layer becomes the attacker: an overlay injects scripts that break the host page, leaks data between sites, or carries an attack from one page to another.

**Edits and repeats**: The passage is revised, or the same words appear more than once on the page, so a quote alone cannot say which occurrence was meant.

**Federation propagation**: A compromised federated service or community uses its legitimate connections to influence, impersonate, or extract from other communities.

**Host page impersonation and interface redressing**: A compromised or malicious website draws convincing copies of Meta-Layer interface elements, or places invisible elements over real ones, to capture clicks, credentials, or consent.

**Launcher crowding and accidental occlusion**: Several well-behaved overlays each place a launch icon in the same screen region, covering one another and the host page's own controls.

**Launcher erosion**: Clients gradually stop registering with the shared launcher and return to their own icons.

**Partially loaded pages**: Long lists and feeds keep only the visible rows on the page, and collapsed or lazily loaded sections are absent until opened, so the anchored passage may not exist when the client looks for it.

**Placement capture**: A client vendor pays or negotiates for a better position in the launcher or overrides the participant's arrangement.

**Re-rendered pages**: Application frameworks replace page elements on every update, and generated class names change between releases, so anchors based on page structure stop matching.

**Security as lock-in**: A platform uses resilience requirements to exclude independent clients.

**Sibling overlay interference**: Another extension or overlay running on the same page – malicious, compromised, or simply careless – covers, imitates, or reads the interface of a Meta-Layer client.

**Silent anchor drift**: Pages change for ordinary reasons: edits, redesigns, personalization, rotating content, re-rendering by frameworks.

**Silent continuation under broken assumptions**: A system keeps operating normally after a dependency it relies on for security – an attestation service, a key server, a revocation list – becomes unreachable or untrustworthy.
