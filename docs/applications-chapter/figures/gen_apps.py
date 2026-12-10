import sys, json
sys.argv = ['x', '/tmp/appfigs/junk']
import gen, gen2
from gen import C, T, box, arrow, wrap
from gen2 import flow, loop, columns, spec, FIGS, add
gen.OUT = '/tmp/appfigs/out'
FIGS.clear()
W = gen.W

# 1. four on one layer: stacked layers
def layers():
    b = ''
    rows = [
        ('Uses that bring the properties to a problem', C['seed'], [('Early Warning', 'Alerts that carry their proof'), ('Prototyping community-governed AI', 'A civic prototype in a participating city')]),
        ('An application in the commons', C['sky'], [('Canopi', 'Conversation anchored to the page')]),
        ('The commons above the page', C['leaf'], [('The Overweb substrate', 'An overlay application environment, shaped by requirements the community sets')]),
        ('Pages people already use', C['muted'], [('Any web page', None)]),
    ]
    y = 0
    for label, col, items in rows:
        h = 112
        b += box(56, y, W - 112, h, gen2.SOFT.get(col, C['band']), stroke=col, r=18, sw=2.5)
        t, _ = T(80, y + 30, label.upper(), 13.5, col, 800); b += t
        n = len(items); gap = 20; iw = (W - 112 - 48 - gap * (n - 1)) / n
        for i, (name, sub) in enumerate(items):
            x = 80 + i * (iw + gap)
            b += box(x, y + 44, iw, 52, C['band'], stroke=C['line'], r=12, sw=1.5)
            t, _ = T(x + 16, y + 76 if not sub else y + 68, name, 18, C['ink'], 800); b += t
            if sub:
                t, _ = T(x + 16, y + 88, sub, 13.5, C['muted'], 600); b += t
        y += h + 18
    return b, y - 18

b, h = layers()
add('apps-four-on-one-layer', 'What Becomes Possible · Purpose of this chapter', 'Three applications, one commons', b, h,
    'The Overweb substrate is the commons above the page. Canopi is an application in it. Early Warning and the civic prototype bring the properties to one concrete problem each.',
    'Four stacked bands. At the bottom, pages people already use. Above them, the Overweb substrate, the commons above the page, an overlay application environment shaped by requirements the community sets. Above that, Canopi, an application in the commons: conversation anchored to the page. At the top, Early Warning, alerts that carry their proof, and prototyping community-governed AI, a civic prototype in a participating city.')

b, h = spec('One alert card', [('Alert level', None), ('Source', 'Who issued it'), ('Location', None), ('Time', None),
                               ('Verification', 'How it was checked'), ('Map', None), ('Mark Safe', 'Tell others you are safe')],
            note='“Information in emergencies is everywhere, but trust is the gap.” (Micah Nyatindo)', col=C['tomato'], ncol=2)
add('apps-early-warning-card', 'What Becomes Possible, section 4 · Early Warning', 'Alerts that carry their proof', b, h,
    'Section 4.2. Each field answers a question a person asks before acting. Badges and provenance make trust visible; smart tags can carry location, source and signals.',
    'An alert card with seven fields: alert level; source, who issued it; location; time; verification, how it was checked; a map; and a Mark Safe button to tell others you are safe. Quote from Micah Nyatindo: information in emergencies is everywhere, but trust is the gap.')

b, h = flow([('Listen', None), ('Deliberate', None), ('Prototype', None), ('Test', None), ('Measure', 'Societal ROI'), ('Improve', 'and listen again')], per_row=6)
t, th = T(56, h + 40, 'People govern every step; AI assists with understanding and coordination.', 18, C['seed'], 700, width=W - 112)
b += t; h += th + 24
add('apps-civic-branch-cycle', 'What Becomes Possible, section 5 · Prototyping community-governed AI', 'A transparent cycle, governed by the people affected', b, h,
    'Section 5.2, from Laura Del Campo’s proposal. Findings, disagreements, limitations and lessons are documented so the community can evaluate the results and revise its approach.',
    'A loop of six steps: listen, deliberate, prototype, test, measure (by societal return on investment), improve, and back to listen. In the centre: people govern; AI assists with understanding and coordination.')

b, h = flow([('Desirable Properties', 'What must be true'), ('Requirements', 'ML-REQ: what systems must satisfy'), ('Architecture decisions', 'ML-ADR: what we choose, and why'), ('Code', 'The Overweb substrate, built in public')], per_row=4)
t, th = T(56, h + 40, 'The community is in the loop at every step. When a property is revised, the requirements, decisions and code that depend on it follow.', 18, C['seed'], 700, width=W - 112)
b += t; h += th + 24
add('apps-dp-to-code', 'What Becomes Possible, section 2 · The Overweb substrate', 'From properties to code', b, h,
    'Section 2.2. A property never goes straight to code: it passes through requirements the community can read, contest and set.',
    'Four steps left to right: Desirable Properties, what must be true; requirements (ML-REQ), what systems must satisfy; architecture decisions (ML-ADR), what we choose and why; code, the Overweb substrate built in public. The community is in the loop at every step, and a revised property flows through to the requirements, decisions and code that depend on it.')

json.dump(FIGS, open('/tmp/appfigs/out/figures.json', 'w'), indent=1)
print(len(FIGS))
