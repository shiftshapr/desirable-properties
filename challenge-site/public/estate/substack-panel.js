/*
 * Estate panel: the next Meta-Layer Monday (and any featured event, as a carousel) on the left, the latest post from
 * the Substack this site promotes on the right, and a "Follow us at" strip of the estate's socials along the bottom
 * (owner, 19 Dec 2026; the Substack half since 10 Dec 2026).
 *
 *   <div data-estate-substack></div>
 *   <script src="https://desirableproperties.org/estate/substack-panel.js" defer></script>
 *
 * Default placement: right below the estate promo panel. v1-launch-panel.js loads this script, and when a page
 * has no [data-estate-substack] mount, one is added after the first [data-dp-v1-panel]. So sites that already
 * carry the promo panel need no change. Put a mount anywhere else to move it; data-substack="off" on the promo
 * panel's mount turns the default off.
 *
 * Which publication: by this site's host (src/lib/estate-substack.ts, SITE_PUBLICATIONS), or the mount's
 * data-pub="gometa|layers|livethestory|dia". Optional on the mount:
 *   data-site="The Overweb"   names the host site in the utm_source parameter
 * Width: at most 1120px. To let the panel fill its container instead, set --estate-panel-max:none on the mount.
 * Staging hosts and localhost can preview another publication with ?substackpub=layers.
 *
 * Everything comes from /api/estate/panel on the server this script was loaded from: feeds, the session plan and
 * featured events (src/data/estate-events.json) are read there, never by the visitor's browser. A half with nothing
 * to show is left out; the panel stays hidden when both are empty.
 * Rendered in a shadow root, so the host site's CSS doesn't touch it.
 * Icons: Simple Icons (CC0), LinkedIn drawn here.
 */
(function () {
  'use strict';
  if (window.__estateSubstackPanel) return;
  window.__estateSubstackPanel = true;

  var script = document.currentScript;
  var API = 'https://desirableproperties.org';
  try {
    if (script && script.src) API = new URL(script.src).origin;
  } catch {}

  var PREVIEW = /^(staging\.|localhost|127\.)/.test(location.hostname);
  var ICONS = {"substack":"M22.539 8.242H1.46V5.406h21.08v2.836zM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46zM22.54 0H1.46v2.836h21.08V0z","youtube":"M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z","x":"M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z","instagram":"M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077","tiktok":"M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z","bluesky":"M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026","facebook":"M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z","discord":"M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z","linkedin":"M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45z"};
  var ROTATE_MS = 8000;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function tag(u, site) {
    if (!u) return u;
    return u + (u.indexOf('?') < 0 ? '?' : '&') + 'utm_source=' + encodeURIComponent(site) + '&utm_medium=estate-substack-panel';
  }

  /** A path on the API's site becomes absolute; https stays; anything else is dropped. */
  function abs(u) {
    if (!u) return '';
    if (u.charAt(0) === '/' && u.charAt(1) !== '/') return API + u;
    return /^https:\/\//.test(u) ? u : '';
  }

  function day(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    } catch {
      return d.toDateString();
    }
  }

  /** Date tile and "Mon, Dec 21 · 10:00–11:30 AM PST", in the visitor's own time zone. */
  function when(ev) {
    var s = new Date(ev.startsAt);
    var e = new Date(ev.endsAt);
    if (isNaN(s.getTime())) return null;
    function f(d, o) {
      try { return d.toLocaleString('en-US', o).replace(/[\u202f\u00a0]/g, ' '); } catch { return ''; }
    }
    var t1 = f(s, { hour: 'numeric', minute: '2-digit' });
    var t2 = isNaN(e.getTime()) ? '' : f(e, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    // "10:00 AM–11:30 AM PST" → "10:00–11:30 AM PST" when both share AM/PM.
    var m1 = t1.match(/ (AM|PM)$/);
    if (m1 && t2.indexOf(' ' + m1[1] + ' ') > 0) t1 = t1.replace(/ (AM|PM)$/, '');
    if (ev.allDay) {
      // A save-the-date: the day as the organisers set it (Pacific), no hours.
      var pt = { timeZone: 'America/Los_Angeles' };
      var g = function (o) { o.timeZone = pt.timeZone; return f(s, o); };
      return {
        wd: g({ weekday: 'short' }),
        dd: g({ day: 'numeric' }),
        mo: g({ month: 'short' }),
        line: g({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + (ev.tentative ? ' \u00b7 Tentative' : ''),
      };
    }
    return {
      wd: f(s, { weekday: 'short' }),
      dd: f(s, { day: 'numeric' }),
      mo: f(s, { month: 'short' }),
      line: f(s, { weekday: 'short', month: 'short', day: 'numeric' }) + ' \u00b7 ' + t1 + (t2 ? '\u2013' + t2 : '') + (ev.tentative ? ' \u00b7 Tentative' : ''),
    };
  }

  var CSS =
    ':host{all:initial;display:block}' +
    '.p{box-sizing:border-box;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e2e8f0;' +
    'background:linear-gradient(100deg,#020617,#0f172a 55%,rgba(124,45,18,.5));border:1px solid rgba(255,103,25,.45);' +
    'border-radius:16px;max-width:var(--estate-panel-max,1120px);margin:16px auto;overflow:hidden}' +
    '.p *{box-sizing:border-box}' +
    '.g{display:grid;grid-template-columns:1fr 1fr}' +
    '.g.one{grid-template-columns:1fr}' +
    '.c{padding:22px 24px;min-width:0;display:flex;flex-direction:column}' +
    '.g:not(.one) .c+.c{border-left:1px solid rgba(148,163,184,.18)}' +
    '.k{margin:0;font-size:12px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#fdba74}' +
    '.ev .k{color:#67e8f9}' +
    'h2{margin:6px 0 0;font-size:21px;line-height:1.25;font-weight:700}' +
    'h2 a{color:#fff;text-decoration:none}h2 a:hover{text-decoration:underline}' +
    '.l{margin:6px 0 0;color:#cbd5e1;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}' +
    '.d{margin:6px 0 0;font-size:13px;color:#94a3b8}' +
    '.a{display:flex;flex-wrap:wrap;gap:10px;margin-top:auto;padding-top:14px}' +
    '.a a{display:inline-flex;align-items:center;border-radius:10px;padding:9px 16px;font-size:14px;font-weight:600;text-decoration:none}' +
    'a.b1{background:#ff6719;color:#fff;border:2px solid #fdba74}a.b1:hover{background:#f97316}' +
    'a.b2{background:#1e293b;color:#fff}a.b2:hover{background:#334155}' +
    'a.b3{background:#0e7490;color:#fff;border:2px solid #67e8f9}a.b3:hover{background:#0891b2}' +
    '.ar{display:flex;gap:16px;align-items:flex-start}' +
    '.i{flex:none;width:150px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#0f172a;box-shadow:0 10px 30px rgba(0,0,0,.6);margin-top:4px}' +
    '.i img{display:block;width:100%;height:100%;object-fit:cover}' +
    '.slides{position:relative;flex:1;display:grid}' +
    '.s{grid-area:1/1;display:flex;flex-direction:column;visibility:hidden;opacity:0;transition:opacity .4s}' +
    '.s.on{visibility:visible;opacity:1}' +
    '.eh{display:flex;gap:16px;align-items:flex-start}' +
    '.t{flex:none;width:64px;border-radius:10px;overflow:hidden;text-align:center;background:#0f172a;border:1px solid rgba(103,232,249,.4);margin-top:4px}' +
    '.t b{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;background:#0e7490;color:#fff;padding:2px 0}' +
    '.t strong{display:block;font-size:26px;line-height:1.15;color:#fff;padding-top:2px}' +
    '.t span{display:block;font-size:12px;color:#94a3b8;padding-bottom:4px;text-transform:uppercase}' +
    '.cv{display:block;width:100%;aspect-ratio:16/6;object-fit:cover;border-radius:8px;margin:10px 0 0}' +
    '.nav{display:flex;align-items:center;gap:8px;margin-top:12px}' +
    '.nav button{all:unset;cursor:pointer;color:#cbd5e1;border-radius:8px;line-height:1}' +
    '.nav button:focus-visible{outline:2px solid #67e8f9;outline-offset:2px}' +
    '.nav .ab{width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;background:#1e293b}' +
    '.nav .ab:hover{background:#334155}' +
    '.nav .dt{width:8px;height:8px;border-radius:50%;background:#475569}' +
    '.nav .dt[aria-current="true"]{background:#67e8f9}' +
    '.f{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 14px;padding:12px 24px;' +
    'border-top:1px solid rgba(148,163,184,.18);background:rgba(2,6,23,.55)}' +
    '.f p{margin:0;font-size:12px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#94a3b8}' +
    '.f ul{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}' +
    '.f a{display:inline-flex;width:36px;height:36px;border-radius:50%;align-items:center;justify-content:center;' +
    'background:#1e293b;color:#e2e8f0;transition:background .15s,color .15s,transform .15s}' +
    '.f a:hover,.f a:focus-visible{background:var(--b);color:#fff;transform:translateY(-1px)}' +
    '.f a:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.f svg{width:18px;height:18px;fill:currentColor}' +
    '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '@media (max-width:760px){.g{grid-template-columns:1fr}.g:not(.one) .c+.c{border-left:0;border-top:1px solid rgba(148,163,184,.18)}' +
    '.c{padding:18px}.ar{flex-direction:column}.i{width:100%}}' +
    '@media (prefers-reduced-motion:reduce){.s{transition:none}.f a{transition:none}}';

  var BRAND = {
    substack: '#FF6719', youtube: '#FF0000', linkedin: '#0A66C2', x: '#000000', instagram: '#E4405F',
    tiktok: '#000000', bluesky: '#1185FE', facebook: '#0866FF', discord: '#5865F2',
  };

  function eventsHtml(events, site) {
    var slides = '';
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      var w = when(ev);
      var url = tag(abs(ev.url), site);
      if (!w || !url) continue;
      var img = abs(ev.image);
      slides +=
        '<div class="s" role="group" aria-roledescription="slide" aria-label="' + esc((i + 1) + ' of ' + events.length + ': ' + ev.title) + '">' +
        '<div class="eh"><div class="t" aria-hidden="true"><b>' + esc(w.wd) + '</b><strong>' + esc(w.dd) + '</strong><span>' + esc(w.mo) + '</span></div>' +
        '<div><p class="k">' + esc(ev.label) + '</p>' +
        '<h2><a href="' + esc(url) + '">' + esc(ev.title) + '</a></h2>' +
        '<p class="d">' + esc(w.line) + '</p></div></div>' +
        (img ? '<img class="cv" src="' + esc(img) + '" alt="" loading="lazy">' : '') +
        (ev.subtitle ? '<p class="l">' + esc(ev.subtitle) + '</p>' : '') +
        '<div class="a"><a class="b3" href="' + esc(url) + '">' + esc(ev.cta || 'Learn more') + '</a></div></div>';
    }
    if (!slides) return '';
    var nav = '';
    if (events.length > 1) {
      nav = '<div class="nav"><button type="button" class="ab" data-go="-1" aria-label="Previous event">\u2039</button>';
      for (var j = 0; j < events.length; j++) {
        nav += '<button type="button" class="dt" data-to="' + j + '" aria-label="Event ' + (j + 1) + '"></button>';
      }
      nav += '<button type="button" class="ab" data-go="1" aria-label="Next event">\u203a</button></div>';
    }
    return '<div class="c ev" role="region" aria-roledescription="carousel" aria-label="Upcoming events">' +
      '<div class="slides" aria-live="polite">' + slides + '</div>' + nav + '</div>';
  }

  function articleHtml(data, site) {
    var post = data && data.ok && data.post;
    if (!post || !post.url || !post.title) return '';
    var url = tag(post.url, site);
    var date = day(post.publishedAt);
    var src = post.image || (data.brandImage ? API + data.brandImage : '');
    var img = src
      ? '<a class="i" href="' + esc(url) + '" tabindex="-1" aria-hidden="true"><img src="' + esc(src) + '" alt="" loading="lazy"></a>'
      : '';
    return '<div class="c" aria-label="' + esc('Latest from ' + data.title + ' on Substack') + '" role="region">' +
      '<p class="k">Latest on Substack \u00b7 ' + esc(data.title) + '</p>' +
      '<div class="ar">' + img + '<div><h2><a href="' + esc(url) + '">' + esc(post.title) + '</a></h2>' +
      (post.subtitle ? '<p class="l">' + esc(post.subtitle) + '</p>' : '') +
      (date ? '<p class="d">' + esc(date) + '</p>' : '') + '</div></div>' +
      '<div class="a"><a class="b1" href="' + esc(tag(data.subscribe, site)) + '">Subscribe free</a>' +
      '<a class="b2" href="' + esc(url) + '">Read the latest</a></div></div>';
  }

  function socialsHtml(socials, site) {
    var items = '';
    for (var i = 0; i < (socials || []).length; i++) {
      var s = socials[i];
      var href = abs(s.href);
      if (!href || !ICONS[s.key]) continue;
      if (s.key === 'substack') href = tag(href, site);
      items += '<li><a href="' + esc(href) + '" target="_blank" rel="noopener" style="--b:' + (BRAND[s.key] || '#334155') + '" title="' + esc(s.name + (s.handle && s.key !== 'substack' ? ' \u00b7 ' + s.handle : '')) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + ICONS[s.key] + '"/></svg>' +
        '<span class="sr">' + esc(s.name) + '</span></a></li>';
    }
    return items ? '<nav class="f" aria-label="Follow us"><p>Follow us at</p><ul>' + items + '</ul></nav>' : '';
  }

  function carousel(root) {
    var slides = root.querySelectorAll('.s');
    var dots = root.querySelectorAll('.dt');
    var box = root.querySelector('.ev');
    var cur = 0;
    var timer = null;
    function show(n) {
      cur = (n + slides.length) % slides.length;
      for (var i = 0; i < slides.length; i++) {
        var on = i === cur;
        slides[i].className = on ? 's on' : 's';
        slides[i].setAttribute('aria-hidden', on ? 'false' : 'true');
        var links = slides[i].querySelectorAll('a');
        for (var k = 0; k < links.length; k++) links[k].tabIndex = on ? 0 : -1;
      }
      for (var j = 0; j < dots.length; j++) dots[j].setAttribute('aria-current', j === cur ? 'true' : 'false');
    }
    show(0);
    if (slides.length < 2 || !box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      if (b.hasAttribute('data-go')) show(cur + Number(b.getAttribute('data-go')));
      else if (b.hasAttribute('data-to')) show(Number(b.getAttribute('data-to')));
      stop();
    });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function start() {
      if (reduce || timer) return;
      timer = setInterval(function () { show(cur + 1); }, ROTATE_MS);
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }
    box.addEventListener('mouseenter', stop);
    box.addEventListener('mouseleave', start);
    box.addEventListener('focusin', stop);
    start();
  }

  function render(host, data) {
    var site = host.getAttribute('data-site') || location.hostname;
    var left = eventsHtml(data.events || [], site);
    var right = articleHtml(data.substack, site);
    if (!left && !right) return;
    host.__esRoot.innerHTML =
      '<style>' + CSS + '</style>' +
      '<section class="p" aria-label="Upcoming events and latest writing">' +
      '<div class="g' + (left && right ? '' : ' one') + '">' + left + right + '</div>' +
      socialsHtml(data.socials, site) + '</section>';
    carousel(host.__esRoot);
    host.hidden = false;
  }

  function load(host) {
    if (host.__esLoaded) return;
    host.__esLoaded = true;
    host.__esRoot = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    host.hidden = true;
    var pub = host.getAttribute('data-pub') || '';
    if (PREVIEW) pub = new URLSearchParams(location.search).get('substackpub') || pub;
    var q = 'site=' + encodeURIComponent(location.hostname) + (pub ? '&pub=' + encodeURIComponent(pub) : '');
    fetch(API + '/api/estate/panel?' + q, { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.ok) render(host, data);
      })
      .catch(function () {});
  }

  function mountAll() {
    var hosts = document.querySelectorAll('[data-estate-substack]');
    if (!hosts.length) {
      var promo = document.querySelector('[data-dp-v1-panel]');
      if (!promo || promo.getAttribute('data-substack') === 'off') return;
      var el = document.createElement('div');
      el.setAttribute('data-estate-substack', '');
      if (promo.getAttribute('data-site')) el.setAttribute('data-site', promo.getAttribute('data-site'));
      if (promo.getAttribute('style')) el.setAttribute('style', promo.getAttribute('style'));
      promo.parentNode.insertBefore(el, promo.nextSibling);
      hosts = [el];
    }
    for (var i = 0; i < hosts.length; i++) load(hosts[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
})();
