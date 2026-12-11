/*
 * Estate Substack panel: the latest post from the Substack this site promotes, with a subscribe link.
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
 * Staging hosts and localhost can preview another publication with ?substackpub=layers.
 *
 * The post comes from /api/estate/substack on the server this script was loaded from: feeds are read there and
 * cached, never by the visitor's browser. The panel stays hidden when there is nothing to show.
 * Rendered in a shadow root, so the host site's CSS doesn't touch it.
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

  var CSS =
    ':host{all:initial;display:block}' +
    '.p{box-sizing:border-box;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e2e8f0;' +
    'background:linear-gradient(90deg,#020617,#0f172a 60%,rgba(124,45,18,.5));border:1px solid rgba(255,103,25,.45);' +
    'border-radius:16px;padding:20px;display:flex;gap:20px;align-items:center;max-width:1120px;margin:16px auto}' +
    '.p *{box-sizing:border-box}' +
    '.i{flex:none;width:200px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#0f172a;box-shadow:0 10px 30px rgba(0,0,0,.6)}' +
    '.i img{display:block;width:100%;height:100%;object-fit:cover}' +
    '.k{margin:0;font-size:12px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#fdba74}' +
    'h2{margin:4px 0 0;font-size:22px;line-height:1.25;font-weight:700}' +
    'h2 a{color:#fff;text-decoration:none}h2 a:hover{text-decoration:underline}' +
    '.l{margin:6px 0 0;color:#cbd5e1;max-width:46rem}' +
    '.d{margin:6px 0 0;font-size:13px;color:#94a3b8}' +
    '.a{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}' +
    '.a a{display:inline-flex;align-items:center;border-radius:10px;padding:9px 16px;font-size:14px;font-weight:600;text-decoration:none}' +
    'a.b1{background:#ff6719;color:#fff;border:2px solid #fdba74}a.b1:hover{background:#f97316}' +
    'a.b2{background:#1e293b;color:#fff}a.b2:hover{background:#334155}' +
    '@media (max-width:640px){.p{flex-direction:column;align-items:flex-start}.i{width:100%}}';

  function render(host, data) {
    var site = host.getAttribute('data-site') || location.hostname;
    var post = data.post;
    var url = tag(post.url, site);
    var date = day(post.publishedAt);
    // The post's own image, else the publication's brand image (served next to this script).
    var src = post.image || (data.brandImage ? API + data.brandImage : '');
    var img = src
      ? '<a class="i" href="' + esc(url) + '" tabindex="-1" aria-hidden="true"><img src="' + esc(src) + '" alt="" loading="lazy"></a>'
      : '';
    host.__esRoot.innerHTML =
      '<style>' + CSS + '</style>' +
      '<section class="p" aria-label="' + esc('Latest from ' + data.title + ' on Substack') + '">' + img +
      '<div><p class="k">Latest on Substack \u00b7 ' + esc(data.title) + '</p>' +
      '<h2><a href="' + esc(url) + '">' + esc(post.title) + '</a></h2>' +
      (post.subtitle ? '<p class="l">' + esc(post.subtitle) + '</p>' : '') +
      (date ? '<p class="d">' + esc(date) + '</p>' : '') +
      '<div class="a"><a class="b1" href="' + esc(tag(data.subscribe, site)) + '">Subscribe free</a>' +
      '<a class="b2" href="' + esc(url) + '">Read the latest</a></div></div></section>';
    host.hidden = false;
  }

  function load(host) {
    if (host.__esLoaded) return;
    host.__esLoaded = true;
    host.__esRoot = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    host.hidden = true;
    var pub = host.getAttribute('data-pub') || '';
    if (PREVIEW) pub = new URLSearchParams(location.search).get('substackpub') || pub;
    var q = pub ? 'pub=' + encodeURIComponent(pub) : 'site=' + encodeURIComponent(location.hostname);
    fetch(API + '/api/estate/substack?' + q, { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.ok && data.post && data.post.url && data.post.title) render(host, data);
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
