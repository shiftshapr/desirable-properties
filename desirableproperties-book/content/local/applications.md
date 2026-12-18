<!-- Not on Gov Hub yet: copied from docs/applications-chapter/APPLICATIONS-CHAPTER-DRAFT.md on 2026-12-17, with the figures pointed at /content/local/assets/apps/. Once the chapter is filed, its ML number goes in sources-sat.json and the rail sync takes this file over. -->
# **What Becomes Possible: Applications Across the Properties**

*Proposed chapter for Version 1.1 of The Layered Web, approved by the 30 November 2026 ballot (24 to 0; results read out on 7 December). Placement proposed: after DP24, as the closing chapter of the book. Draft r00, open for community review.*

## **Purpose of This Chapter**

The twenty-four Desirable Properties are written one at a time. Each names a condition, the threats it answers and the mechanisms that carry it. But no one meets a property on its own. A person meets an application: a place to read, an alert, a decision their city is about to make. Whatever an application does well or badly, it does through many properties at once.

This chapter shows that meeting point. It describes the Overweb substrate, the commons above the page that applications are meant to run in, and three applications on it, each proposed or presented in the community's sessions. It traces which properties each one draws on, how they combine, and what each still leaves open. On 30 November the community voted to add "a chapter of cross-DP use cases and pilot demonstrations, as examples of what becomes possible". This is that chapter.

Like the Introduction, it is non-normative. It adds no property and no requirement, and it does not certify any application. An application described here is an example of the properties working together, not a statement that it satisfies them.

![Three applications, one commons](/content/local/assets/apps/apps-four-on-one-layer.png)

*Figure: The Overweb substrate is the commons above the page, an overlay application environment. Canopi is an application above the page, to be re-engineered onto the substrate. Early Warning and a community-governed civic AI prototype are uses that bring the properties to a concrete problem.*

## **1\. Why Applications Belong in the Book**

### **1.1 Properties Combine**

The Introduction describes the properties as a map of dependency and emergence: foundational properties set the minimum conditions, intermediate ones enable coordination, and higher-order ones support collective intelligence. A map of dependency is easiest to read when something travels across it. Each application below starts with one problem and crosses many chapters to solve it. Following one through shows why DP1 matters to an emergency alert, or why DP4 matters to a city's deliberation, in a way a single chapter cannot.

### **1.2 Examples, Not Certificates**

There is no conformance testing for the Desirable Properties yet. So this chapter makes no claim that any application meets them. It says which properties an application draws on and what that combination makes possible. Whether a particular implementation honors those properties has to be checked in that implementation.

The applications are also not endorsed over others. They are here because members of this community proposed or presented them, and the community voted for a chapter of examples. Other applications can join the chapter the same way (section 7).

### **1.3 How to Read Each Application**

Section 2, on the Overweb substrate, describes the environment the applications run on. Each application after it follows the same shape:

- **The problem**: what the application responds to, in its proposer's terms.
- **The application**: what it does, at the point where people meet it.
- **Properties it draws on**: the Desirable Properties, and their sections, that the application depends on.
- **What it shows**: what the combination makes possible that no single property does.
- **Open questions**: what its proposer has asked, or what the chapters it relies on leave open.

The open questions come only from the proposer's own words or from the text of the Desirable Properties. This chapter does not add questions of its own.

## **2\. The Overweb Substrate: A Commons Above the Page**

The Overweb is not one of the applications in this chapter. It is the substrate they are meant to run on: an overlay application environment, a commons above the webpage. This chapter calls it the Overweb substrate. It comes first because the other three sit on it, and because the way it is shaped shows how the Desirable Properties are meant to reach code.

### **2.1 What the Overweb Substrate Is**

The Overweb is the coordination layer the book's requirements and architecture decisions describe: a Meta-Layer where trust, context, presence and governance persist across platforms. As a substrate it carries what overlays, smart tags, presence, filters, meta-communities and governance all rely on, so that applications built on it share one identity space and one security model, and one way of managing how AI agents act in that environment, kept as lightweight and protocol-agnostic as possible.

It is a commons rather than a platform. No single operator owns what sits above the page. Communities govern their own spaces in it, and applications from many builders coexist on the same page.

The Overweb also has a history the book already records. The first edition of *The Metaweb* described the Overweb as a community-governed space with its own Bill of Rights, and the Rights chapter of this book grew from those rights. The Rights chapter widened their scope to the whole Meta-Layer; the Overweb is one place where communities can adopt them.

### **2.2 One Layer Among Layers**

The Metaweb is the web as it becomes with a Meta-Layer above it: existing websites plus the shared overlay of spaces, names, communities and tools that connects them. The Meta-Layer need not be a single layer. There can be many layers above the page, built by other organizations and enterprises for other purposes, and a person may move among several of them.

The Overweb is one of those layers. What sets it apart is its intent: it is the layer that sets out to afford basic human digital rights. The first edition of *The Metaweb* put the contrast plainly: "You have rights on the Overweb. You don't have rights on Today's Web. Depending on where you are, you may have rights on the Metaweb." Other layers may honor some of those rights, or none. The Overweb is meant to make them part of the substrate itself, so that every application on it inherits them.

The substrate is also not one application. It is meant to host many applications of every kind, including many applications like Canopi, built by different builders and chosen by the people who use them. Those applications draw on the substrate's shared services, such as identity, provenance and governance, rather than each building its own. No one of them is the Overweb, and none controls it.

![The Overweb among the layers of the Metaweb](/content/local/assets/apps/apps-layers-of-the-metaweb.png)

*Figure: The Metaweb can hold many layers above the page. The Overweb is the one that sets out to afford basic human digital rights, and it hosts many applications.*

### **2.3 From Properties to Code**

The Overweb substrate is shaped by a circuit that runs from the Desirable Properties to code, with the community in the loop at each step:

- **Desirable Properties**: what must be true, written and approved by the community. This book.
- **Requirements (ML-REQ)**: what systems must satisfy, stated as testable requirements derived from the accepted properties.
- **Architecture decision records (ML-ADR)**: what is chosen, and why, with the rationale written down.
- **Code**: the Overweb substrate built to those decisions, in public.

The circuit keeps running. When a property is revised, the requirements derived from it are revisited, and the decisions and code that depend on them follow. A property is never turned straight into code: it passes through requirements the community can read, contest and set.

![From properties to code](/content/local/assets/apps/apps-dp-to-code.png)

*Figure: The DP-to-code circuit (section 2.3). Each step is published, and the community is in the loop at every one.*

### **2.4 How the Overweb Substrate Draws on the Properties**

The Overweb substrate draws on the properties through the requirements the community sets. Which properties weigh most, and how each is met, is decided step by step in that circuit, not in this chapter. Some properties already name its shape: DP8 §10.1 describes overlay-based governance, and DP24 §6 and §7 describe the layers and a shared launcher so that many overlays can coexist on a page without covering, crowding or imitating one another. DP4 already treats a concrete choice, adopting a particular data-protection protocol, as "an Overweb ADR decision, not a DP4 requirement".

### **2.5 What It Means for the Applications**

A commons above the page makes the properties portable. When identity, provenance, governance and containment are set once, in the environment, an application does not have to rebuild them, and a person does not lose them when they move from one site to another. Each of the applications that follow is meant to rely on that.

### **2.6 Open Questions**

- DP19 asks whether Metaweb, Overweb and related terms are clearly distinguished. The book's glossary defines each, but readers may still meet the names used loosely.
- DP24 §19 asks: "Should the Meta-Layer honor a signal from a site that does not want to be annotated, and if so, which signal, and with what exceptions?" The answer decides how far any layer above the page can reach.

## **3\. Canopi: Conversation Anchored to the Page**

### **3.1 The Problem**

The Introduction describes today's Web as a low-coordination environment (§6.1). The opening statement of the 7 December session put the cost plainly: a claim lives on one page, its evidence on another, and its rebuttal in a thread no one links to. Conversation about a page happens somewhere else, out of sight of the next reader, and is lost when the feed moves on.

### **3.2 The Application**

Canopi is an overlay application. It opens as a sidebar beside any page, through a browser extension or embedded by a site, and lets people leave notes on the page itself or anchored to a passage within it. Others reply to, quote, bookmark and react to those notes. Notes belong to communities, so a reader sees the conversations of the communities they chose, and a badge beside an anchored passage shows how many posts are there. Participants decide whether others see that they are present.

Canopi is a demonstration of many of the elements of the Overweb: overlays beside any page, conversation anchored to passages, communities, presence and visible signals. It does not yet offer many of the Overweb's affordances, such as data sovereignty and AI containment, which belong to the substrate. Canopi runs as a standalone application today. It will be re-engineered to run on the Overweb substrate as the substrate's services become available, and it will then be one of many applications like it there.

Canopi works asynchronously on purpose. It uses stigmergy: people leave traces on a page or passage, and others build on them later, the way ants coordinate through what they leave behind. The conversation stays where the text is, so a reader who arrives a month later finds it.

This book is one place Canopi is used. Readers propose changes to a chapter from the passage itself: a patch changes the text, an insert adds text above or below it. The proposal is anchored to the exact words it concerns and goes to the chapter's co-editors for review. Several proposals in Version 1.1, including the one behind section 5, began this way.

### **3.3 Properties It Demonstrates, and Properties It Awaits**

The elements Canopi demonstrates draw on:

- **DP2** §7: presence that participants shape, with control over who sees them.
- **DP8**: the collaborative environment and meta-communities that notes belong to.
- **DP14** §5.9: signals, such as a badge count, that match the underlying state.
- **DP22** §7.1: memory objects with durable reference, so a conversation can be found again.
- **DP24** §5.9: anchors that keep finding their passage, or show that they cannot.

Other properties describe affordances that the Overweb substrate is meant to carry and that Canopi will draw on once it runs there, among them:

- **DP4**: data sovereignty and privacy, including personas as context boundaries (§6.2).
- **DP13**: AI containment, bounding what agents can do in the layer.

### **3.4 What It Shows**

Anchoring turns commentary into context. A note tied to the words it concerns can be checked against them; a proposal tied to a passage can be reviewed where it applies. Together these elements let a page carry its own discussion, which is the Introduction's "context as infrastructure" at the size of a single paragraph.

### **3.5 Open Questions**

- The same DP24 §19 question applies here: whether notes may be anchored on a page whose site has signalled that it does not want to be annotated.
- In the 7 December session, participants asked for a place where people can say what they are working on. Whether that belongs in an application like this, or elsewhere, was left open.

## **4\. Early Warning: Alerts That Carry Their Proof**

*Proposed as a case study by Micah Nyatindo (30 November and 7 December 2026).*

### **4.1 The Problem**

Micah Nyatindo was among the people affected by floods in Kenya early in 2026. In his words, "the information was out there", but it "couldn't reach them earlier on for them to prepare". It was scattered across WhatsApp groups and social media, and "people couldn't tell which information to trust."

In a flood or a fire, alerts reach people from the weather service, radio, WhatsApp and social media. "The hard part isn't getting information; it's knowing which alerts to trust and what to do." His summary: "information in emergencies is everywhere, but trust is the gap."

### **4.2 The Application**

Early Warning on the Meta-Layer does not add one more alerting app. Its aim is to bring alerts about wildfires, floods, earthquakes and other emergencies "directly to where people already are": an overlay and sidebar that keep alerts visible on any page a person is using.

Each alert is a card with context. It shows the alert level, the source, the location and the time, with the details of how it was verified and a map. In Micah's phrase, these are "alerts that carry their proof". Badges and provenance make trust visible at a glance; smart tags can carry the location, the source and the signals behind an alert; and those signals can help avoid notification fatigue. A *Mark Safe* button lets a person in the affected area, for example on higher ground during a flood, tell others that they are safe.

Micah has proposed a small pilot: one live public source per country, clearly labelled as testing, with a small group.

![Alerts that carry their proof](/content/local/assets/apps/apps-early-warning-card.png)

*Figure: One alert card. Each field answers a question a person asks before acting: what level, from whom, where, when, and how it was checked.*

### **4.3 Properties It Draws On**

- **DP1** §9.1 and §11.3: accountability bound to actions, and AI outputs bound to responsible entities, so an alert has someone who stands behind it.
- **DP14** §5.9: real-time signals that show validity and uncertainty, and warnings that state assessed risk "promptly enough to inform the participant's next action".
- **DP15** §5.8 and §5.9: provenance envelopes that keep an alert's origin intact as it travels, and verification that a person can read.
- **DP2** §7: the person decides who sees that they marked themselves safe.
- **DP4** §5.1 and §5.5: location shared for one purpose, and for as long as the emergency lasts.
- **DP23**: alerts that reach people in the language they read.
- **DP24** §7: an alert that stays visible beside other overlays without being hidden or crowded out.

### **4.4 What It Shows**

Provenance and real-time transparency are usually discussed as protections against falsehood. Early Warning shows them as something a person uses in a hurry. When the source, the time and the verification travel with the alert, deciding whether to trust it becomes part of reading it.

### **4.5 Open Questions**

These are Micah Nyatindo's questions to the community:

- "What makes an alert trustworthy?"
- "What do you need to see before acting?"
- "Which sources should we connect first?"
- He also asked for introductions to weather or disaster agencies that could help test a pilot.

## **5\. Prototyping Community-Governed AI and Measuring Societal ROI**

*Proposed by Laura Del Campo as an insert to DP12, under this title (October 2026). In the 30 November session she described it as "a community outreach program where we turn these principles into practice and actually put them into action."*

### **5.1 The Problem**

Laura Del Campo's proposal opens with one question: "How do we move from community-based AI governance as a principle to something people can actually test, measure, and improve?"

DP12 sets out how communities govern AI. Its path toward an ML-RFC (§16) asks for "live governance pilots" and says progress "should be demonstrated through working systems, not only specifications." Laura Del Campo's civic prototype is one form such a pilot could take.

### **5.2 The Application**

The proposal is a citizen-led, AI-enhanced civic prototype in a participating city. "Rather than creating an entirely new technological system, the prototype could connect existing tools, local institutions, technical expertise, and community knowledge to address real public challenges." Residents, educators, workers, businesses, civic organizations, public officials and AI experts would work together on issues such as housing affordability, education, agriculture and public services.

AI would help "summarize evidence, explain proposals, translate information, identify competing perspectives, and make complex information more accessible." But "the people affected by these systems must have a meaningful role in governing them", and people "retain responsibility for consequential decisions."

A city would begin with one clearly defined challenge. Residents and experts identify the problem, set safeguards, decide what to test and define measurable outcomes. The work follows a transparent cycle: **Listen → Deliberate → Prototype → Test → Measure → Improve.** "Participation should be voluntary, accessible, and welcoming to people with different backgrounds, beliefs, abilities, and levels of technological understanding." Findings, disagreements, limitations and lessons are documented so the community can evaluate results and revise its approach.

![The civic prototype cycle](/content/local/assets/apps/apps-civic-branch-cycle.png)

*Figure: The cycle from Laura Del Campo's proposal. People govern every step; AI assists with understanding and coordination.*

### **5.3 Measuring Societal ROI**

The proposal measures success differently. "Traditional return on investment measures financial value. But when AI becomes part of public life, financial efficiency alone cannot tell us whether a system is advancing society." **Societal return on investment** "asks whether technological investments produce meaningful, measurable improvements in people's lives, communities, and collective capacity to advance together."

The measures are defined by the community before deployment. The proposal names seven:

- **Human agency**: do residents gain greater understanding, choice and influence over decisions affecting their lives?
- **Public participation**: are more people able and willing to participate, including those historically excluded?
- **Community well-being**: are outcomes improving in affordability, education, health, employment and access to services?
- **Trust and accountability**: can people understand, question, challenge and correct AI-assisted processes?
- **Equity and accessibility**: are benefits reaching different communities, or concentrating among those already advantaged?
- **Social cohesion and belonging**: are people from different backgrounds finding common ground, building trust across differences, and feeling comfortable participating?
- **Collective capacity**: is the community becoming better equipped to cooperate, navigate disagreement, make informed decisions and solve future challenges?

Cohesion is not agreement. "Social cohesion should not be measured simply by how often people agree. A healthy civic ecosystem makes room for disagreement without turning differences into division." It means building trust across differences and strengthening a community's collective capacity to cooperate, without requiring agreement. Evaluation could ask whether participants feel heard and respected, whether previously disconnected groups are taking part, whether people trust the fairness of the process, and whether collaboration continues across differences. Success "would mean more people having the opportunity, confidence, and willingness to participate. Not everyone arriving at the same conclusion." Societal ROI should rest on "meaningful feedback from affected residents, transparent evidence, and comparisons against conditions before implementation", drawing on both participation data and voluntary, privacy-respecting community feedback. It should also count "unintended consequences, costs, and tradeoffs. A system that improves efficiency while reducing privacy, trust, belonging, or meaningful participation cannot automatically be considered a societal success."

The measures belong to the community: communities "should help define what progress means and evaluate whether it is being achieved. Not simply accept the measurements selected by technology providers or government administrators."

### **5.4 Building a Replicable Civic Ecosystem**

"The objective is not to establish one ideal technological city." It is "to develop a practical, adaptable framework through which communities can responsibly test emerging technologies while retaining meaningful authority over their use." Approaches that work could be documented and shared across municipalities, so other communities can learn from the evidence, adapt the governance rules to local needs and evaluate outcomes independently.

In Laura Del Campo's words: "The goal is not simply for AI to serve communities, but for communities to govern how AI serves them and determine whether it is genuinely advancing their collective well-being." Connecting community governance, social cohesion and measurable societal ROI is how "we can begin moving from promises of technological abundance toward demonstrated human progress."

### **5.5 Properties It Draws On**

The proposal names three properties itself:

- **DP12**, Community-based AI Governance: communities "help establish, review, challenge, and revise the rules governing civic AI." See §5.11 (AI-assisted governance with bounds), §10 (proposal, deliberation, ratification, appeal) and §16 (live governance pilots).
- **DP4**, Data Sovereignty and Privacy: individuals "retain meaningful control over their personal information, identity, and consent."
- **DP13**, AI Containment: AI systems "operate within transparent, enforceable boundaries, with human oversight, accountability, and mechanisms for correction."

Reviewing this section in December 2026, Laura Del Campo named three more properties that strengthen the application:

- **DP19**, Amplifying Presence and Community Engagement: cultivating public awareness, education, community-led outreach and meaningful sustained participation, without reducing engagement to a metric of attention.
- **DP20**, Community Ownership: communities with meaningful and exercisable rights, decision-making authority, and a stake in the civic infrastructure and value they create together.
- **DP22**, Civic Memory & Epistemic Continuity: preserving the knowledge, deliberations, disagreements, findings and lessons a community accumulates, so progress can continue across technological, institutional and generational transitions.

The chapters also carry other parts of the cycle: DP23 for participation across languages, and DP14 for showing people how an AI-assisted summary was produced.

### **5.6 What It Shows**

The civic prototype takes governance out of the specification and into a city. It also answers a question the properties raise but do not settle on their own: how a community knows whether its governance is working. Societal ROI makes that a measure the community defines in advance, and keeps disagreement on the record rather than counting it as failure. And because the framework is meant to be replicated, what one city learns becomes evidence another can use. As the proposal ends: "The ultimate measure of advancement is not only what technology enables us to accomplish, but what it helps us become capable of accomplishing together."

### **5.7 Open Questions**

From the proposal:

- Its opening question stands: how do we move from community-based AI governance as a principle to something people can actually test, measure, and improve?
- It proposes "a participating city" and "one clearly defined community challenge". Laura Del Campo's current focus is an initial prototype in a California city, but she prefers not to fix the framework to a particular municipality or challenge: both should emerge through community engagement, collaborative opportunities and local needs.

## **6\. What the Applications Show Together**

| Property | Canopi | Early Warning | Civic prototype |
|---|---|---|---|
| DP1 Federated Authentication & Accountability | | ● | |
| DP2 Participant Agency | ● | ● | ● |
| DP4 Data Sovereignty and Privacy | | ● | ● |
| DP12 Community-based AI Governance | | | ● |
| DP13 AI Containment | | | ● |
| DP14 Trust and Transparency | ● | ● | ● |
| DP15 Security and Provenance | | ● | |
| DP19 Amplifying Presence and Community Engagement | | | ● |
| DP20 Community Ownership | | | ● |
| DP22 Civic Memory | ● | | ● |
| DP23 Universal Participation | | ● | ● |
| DP24 Cross-Layer Resilience | ● | ● | |

*Table: Where each application draws most. Canopi's column shows the elements it demonstrates today. Every application draws on more properties than are marked.*

Three patterns run through all three applications.

**Trust is shown where it is needed.** A badge beside a passage, a source on an alert card, a record of how a civic summary was made: each puts the evidence for trusting something at the point where a person decides. This is DP14 and DP15 doing their work at the interface.

**People stay in the loop.** None of the three hands a consequential decision to a system. The person decides whether to act on an alert, whether to be seen, and, in a city, what to govern and how to measure it.

**Things come to where people already are.** None asks people to move to a new platform. The layer sits above the pages they already use, and the civic prototype connects tools and institutions that already exist.

## **7\. How Applications Join This Chapter**

This chapter is meant to grow. An application joins it the way any change joins the book: someone proposes it, the community reviews it, and it is adopted before a version's freeze. A proposal should follow the shape in section 1.3, quote its proposer for the problem and the open questions, and name the properties it draws on by chapter and section.

Applications that are only ideas are welcome. So are pilots with results. What the chapter asks of each is honesty about what it shows, and the same restraint the Rights chapter asks of its markers: an example that claims less and shows its open questions is worth more than one that claims too much.

## **Notes**

1. The 30 November ballot question read: "Should the book add a chapter of cross-DP use cases and pilot demonstrations, as examples of what becomes possible?" It passed 24 to 0. The results were read out at the 7 December session.
2. Micah Nyatindo's words are from the session transcripts of 30 November (his presentation of Early Warning) and 7 December (his proposal of it as a case study).
3. Laura Del Campo's words are from her proposed insert to DP12, "Prototyping Community-Governed AI and Measuring Societal ROI", filed from the book on 22 October 2026 (full text supplied by the author in December 2026), and from the 30 November session transcript.
