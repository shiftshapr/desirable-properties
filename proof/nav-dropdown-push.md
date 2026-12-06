# Header dropdowns hidden while the Canopi sidebar is open (5 Dec 2026)

Symptom: on desirableproperties.org the header dropdowns (Version 1.0, About, Events, Workgroups,
Discuss & Patch) did nothing when clicked.

Cause: with the Canopi sidebar open, `globals.css` gives `.site-header-nav` `overflow-x: auto`
(html.canopi-embed-push-open). A non-visible overflow-x forces overflow-y to clip as well, so each
menu opened inside the nav (aria-expanded=true, menu in the DOM) but was clipped to the 20 px tall
nav: invisible and unclickable. With the sidebar closed the menus worked.

Fix: the desktop dropdown panels render in a portal on `document.body` with fixed positioning under
their button (`src/components/NavDropdownMenu.tsx`), so no header overflow can clip them. The
outside-click handler also counts clicks inside the portal panel. Mobile menu unchanged.

Test: `BASE_URL=http://localhost:3123 node challenge-site/scripts/nav-dropdown-push.test.mjs`
(local `next dev` of this branch, Chromium 1280x900)

- Before fix: `AssertionError: sidebar open: "Version 1.0 menu" opened but its first link is hidden or covered`
- After fix: `ok: 5 dropdowns with sidebar closed, 5 with sidebar open; About > /challenge navigates`

Also checked at 1100 and 1400 px wide, sidebar open and closed: every menu's first link is the
top element at its own position (elementFromPoint).

Screenshot (sidebar open, About menu): `proof/nav-dropdown-push/sidebar-open-about-menu.png`

Not checked: the live site itself (not reachable from the cloud session); staging after deploy.
