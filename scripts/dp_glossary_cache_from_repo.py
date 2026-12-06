#!/usr/bin/env python3
"""Build a dp_glossary_draft.py --cache folder from the chapter text in this repo.

Use it where interfacehub.net's public API can't be reached (e.g. a sandbox).
desirableproperties-book/content/local/dpN.md is synced from Gov Hub by
govhub_sync_rails.py, so splitting it on blank lines gives the same passages
the chapter-passages API returns, near enough for drafting (checked against
the 10 Nov API run: DP1, DP7 and DP14 blocks differ only where the chapters
were edited since).

    python3 scripts/dp_glossary_cache_from_repo.py . /tmp/dp-glossary-cache
    python3 scripts/dp_glossary_draft.py --cache /tmp/dp-glossary-cache --offline
"""
import json, re, sys, subprocess
from pathlib import Path
repo = Path(sys.argv[1]); out = Path(sys.argv[2])
meta = {  # from Gov Hub document list, 5 Dec 2026
 "DP1":("ML-Draft-008","avfbkagl","DP1 - Federated Auth & Accountability"),
 "DP2":("ML-Draft-009","tdr7e0xe","DP2 - Participant Agency & Empowerment"),
 "DP3":("ML-Draft-010","bptucnnk","DP3 - Adaptive Governance for an Exponentially Growing Community"),
 "DP4":("ML-Draft-011","rzif7bim","DP4 - Data Sovereignty & Privacy"),
 "DP5":("ML-Draft-012","kceeygnx","DP5 - Decentralized Namespace"),
 "DP6":("ML-Draft-013","egl2wnnf","DP6 - Commerce"),
 "DP7":("ML-Draft-014","3kud2xmo","DP7 - Interoperability"),
 "DP8":("ML-Draft-015","blzqopyd","DP8 - Meta-communities"),
 "DP9":("ML-Draft-016","b18kbksn","DP9 - Developer & Community Incentives"),
 "DP10":("ML-Draft-017","q8q132sr","DP10 - Education"),
 "DP11":("ML-Draft-002","j64tnris","DP11 - Safe and Ethical AI"),
 "DP12":("ML-Draft-003","onn2fkzk","DP12 - Community Governance of AI"),
 "DP13":("ML-Draft-004","y35qko15","DP13 – AI Containment"),
 "DP14":("ML-Draft-018","qnbbe3ki","DP14 - Trust & Transparency"),
 "DP15":("ML-Draft-019","yu9ajp3x","DP15 — Security & Provenance"),
 "DP16":("ML-Draft-020","1n34m2mg","DP16 — Roadmap & Milestones"),
 "DP17":("ML-Draft-021","t4q8puic","DP17 - Financial Sustainability"),
 "DP18":("ML-Draft-022","xxf5ny7l","DP18 - Feedback Loops & Reputation"),
 "DP19":("ML-Draft-023","nn2shgy8","DP19 - Amplifying Presence & Community Engagement"),
 "DP20":("ML-Draft-024","fo686uq9","DP20 - Community Ownership"),
 "DP21":("ML-Draft-025","73088jr6","DP21 - Multi-Modal Interactions & Experiences"),
 "DP22":("ML-Draft-028","6422afd8-2c21-40bb-9541-1c40b17977f3","DP22 – Civic Memory & Sensemaking Continuity"),
 "DP23":("ML-Draft-030","393b54c8-e08b-4675-a88f-32bb0c493914","DP23 – Universal Participation & Linguistic Interoperability"),
 "DP24":("ML-Draft-056","31dbc0da-eafa-43f0-887d-9af6f2ef01e7","DP24 – Cross-Layer Resilience and Compromise Containment"),
}
sha = subprocess.run(["git","-C",str(repo),"log","-1","--format=%h %cI","--","desirableproperties-book/content/local"],capture_output=True,text=True).stdout.split()
out.mkdir(parents=True, exist_ok=True)
for dp,(label,draft,name) in meta.items():
    t = (repo/f"desirableproperties-book/content/local/{dp.lower()}.md").read_text()
    t = re.sub(r"\A---\n.*?\n---\n", "", t, flags=re.S)  # front matter
    h1 = re.search(r"(?m)^# (.+)$", t)
    name = h1.group(1).strip() if h1 else name
    ps = [p.strip() for p in re.split(r"\n\s*\n", t) if p.strip()]
    (out/f"{dp}.json").write_text(json.dumps({"passages": ps}))
    (out/f"{dp}.meta.json").write_text(json.dumps({"dp":dp,"draft_id":draft,"label":label,"name":name,
        "fetched_at":f"Gov Hub text as synced to desirable-properties {sha[0]} ({sha[1]})"}))
    print(dp, len(ps))
