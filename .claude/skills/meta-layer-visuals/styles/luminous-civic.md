# Style 2: luminous-civic

For **article images** (Substack posts and essays), made by ChatGPT through Baton. Photoreal people and places with warm
light, and a thin layer of light above them for the meta-layer. Never drawn in code.

The style's own words come from the owner's private visual style guide, so they are not in this public repo. They live in
section 8 of the copy of this skill in the owner's Claude account. `scripts/article_images.py` takes them from the file
named in `$META_LAYER_ARTICLE_STYLE`, then from `styles/luminous-civic.private.md` (git ignores it), then from
`~/.claude/skills/meta-layer-visuals/SKILL.md`, and makes nothing without them. They are one line for each kind:

    Scene lock: ...
    Personal lock: ...
    Diagram lock: ...

- **Scene**: an article about the meta-layer, AI, communities or the web.
- **Personal**: an essay about a life, with the layer used lightly or not at all.
- **Diagram**: a mechanism, a path or a contrast that is faster to see than to read.

## Don't

- Don't put words in a scene. Diagram labels are one to four words, and the rest goes in the caption.
- Don't show a real, identifiable person, family and friends included. Show the situation.
- Don't recreate a real disaster, crime or private event.
