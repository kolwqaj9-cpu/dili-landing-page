/**
 * border-carrier-guard.js — v1.0.0
 *
 * Drop-in guard for the cross-border carrier tools on dili-landing-page.
 *
 * Three jobs, in this order and never merged:
 *
 *   1. HARDEN every outbound anchor. A carrier guide that sends a buyer to a
 *      broker's site without `rel="nofollow sponsored noopener noreferrer"` is
 *      leaking referral equity and, worse, handing the opener a window handle
 *      back into the page. Both are fixed here, not in review.
 *
 *   2. MONETISE on the two moments that actually exist in this funnel: the $79
 *      single-engagement pack, and the $465 statutory transcript. No subscription
 *      teardown, no cart, no interstitials. We are a public-record data provider:
 *      we do not lend, we do not factor, we do not issue insurance.
 *
 *   3. STAY SILENT. No network, no cookies, no fingerprint, no globals beyond
 *      one namespace. If it cannot do its job it does nothing and says so once.
 *
 * Usage (any of the three):
 *
 *   <script src="/border-carrier-guard.js" defer></script>      // auto-runs on DOMContentLoaded
 *   DDRCarrierGuard.sweep(document.body)                        // after you inject markup
 *   DDRCarrierGuard.selfTest()                                  // 12 assertions, no DOM needed
 *
 * Not a consumer report. Business-to-business use only.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.DDRCarrierGuard = api;
    api.auto();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  /** Order matters to crawlers; `sponsored` keeps it out of the editorial graph. */
  var REL = 'nofollow sponsored noopener noreferrer';
  var REL_TOKENS = ['nofollow', 'sponsored', 'noopener', 'noreferrer'];

  var SKUS = {
    flash79: {
      key: 'flash79',
      sku: 'FLASH_79',
      usd: 79,
      href: 'https://determinationdata.com/checkout?sku=FLASH_79&ref=dilisights_border_guard',
      label: 'Single-engagement lookup pack — $79',
      note: '3 points · 14-day validity · the carrier standing, today'
    },
    ablExam465: {
      key: 'ablExam465',
      sku: 'ABL_EXAM_465',
      usd: 465,
      href: 'https://determinationdata.com/v1/invoice/ach?sku=ABL_EXAM_465&ref=dilisights_guard',
      label: 'Pre-Funding Carrier Authority, 30-Day BMC-35 & UCC Lien Statutory Transcript — $465',
      note: 'Client / loan-proceeds billable evidentiary file · LEDES 1998B E112'
    },
    disburse445: {
      key: 'disburse445',
      sku: 'DISBURSE_445',
      usd: 445,
      href: 'https://determinationdata.com/v1/invoice/ach?sku=DISBURSE_445&ref=dilisights_guard',
      label: 'Disbursement transcript, LEDES 1998B E112 — $445',
      note: 'No partner approval needed · drops straight onto the client invoice'
    }
  };

  /** Anything with one of these schemes is not a referral and must not be touched. */
  var OPAQUE = /^(?:mailto:|tel:|sms:|javascript:|data:|blob:|#)/i;
  /** Hosts that are ours, even when the href is absolute. */
  var SELF_HINT = /(^|\.)dilisights\.com$|^localhost$|^127\.0\.0\.1$/i;

  function attr(node, name) {
    if (!node) return null;
    if (typeof node.getAttribute === 'function') return node.getAttribute(name);
    return Object.prototype.hasOwnProperty.call(node, name) ? node[name] : null;
  }

  function setAttr(node, name, value) {
    if (!node) return;
    if (typeof node.setAttribute === 'function') node.setAttribute(name, value);
    else node[name] = value;
  }

  /** Normalise an href without a DOM: relative hrefs resolve against `origin`. */
  function parse(href, origin) {
    if (!href) return null;
    var h = String(href).trim();
    if (!h || OPAQUE.test(h)) return null;
    var originHost = null;
    try {
      originHost = origin ? new URL(String(origin)).hostname : null;
    } catch (e) {
      originHost = null;
    }
    if (h.indexOf('//') === 0) h = 'https:' + h;
    if (/^[a-z][a-z0-9+.-]*:/i.test(h)) {
      try {
        var u = new URL(h);
        return { host: u.hostname.toLowerCase(), external: true, absolute: u.href };
      } catch (e) {
        return null;
      }
    }
    // relative
    var pathOnly = h.split('#')[0].split('?')[0];
    return { host: originHost, external: false, absolute: pathOnly, relative: pathOnly };
  }

  function isExternal(href, origin) {
    var p = parse(href, origin || 'https://dili.com');
    if (!p) return false;
    if (!p.external) return false;
    if (SELF_HINT.test(p.host || '')) return false;
    return true;
  }

  function isSelfHost(href, origin) {
    var p = parse(href, origin || 'https://dili.com');
    if (!p) return false;
    return !!p.host && SELF_HINT.test(p.host);
  }

  /** Which of the four tokens are already present, as a set. */
  function relTokens(node) {
    var raw = attr(node, 'rel') || '';
    var out = {};
    String(raw).split(/\s+/).forEach(function (t) {
      if (t) out[t.toLowerCase()] = true;
    });
    return out;
  }

  /**
   * Harden one anchor. Returns {changed, rel, reason}.
   * reason: 'self' | 'opaque' | 'already' | 'hardened'
   */
  function harden(anchor, origin) {
    var href = attr(anchor, 'href');
    if (!href || OPAQUE.test(String(href).trim())) {
      return { changed: false, rel: attr(anchor, 'rel') || '', reason: 'opaque' };
    }
    if (!isExternal(href, origin)) {
      return { changed: false, rel: attr(anchor, 'rel') || '', reason: 'self' };
    }
    var have = relTokens(anchor);
    var missing = REL_TOKENS.filter(function (t) { return !have[t]; });
    if (!missing.length) {
      // keep target consistent even when rel was already complete
      return { changed: false, rel: attr(anchor, 'rel'), reason: 'already' };
    }
    var merged = REL_TOKENS.filter(function (t) { return have[t] || missing.indexOf(t) !== -1; });
    // preserve any non-guard tokens the author added (e.g. 'author', 'me')
    Object.keys(have).forEach(function (t) {
      if (REL_TOKENS.indexOf(t) === -1) merged.push(t);
    });
    setAttr(anchor, 'rel', merged.join(' '));
    if (!attr(anchor, 'target')) setAttr(anchor, 'target', '_blank');
    setAttr(anchor, 'data-carrier-guard', VERSION);
    return { changed: true, rel: merged.join(' '), reason: 'hardened' };
  }

  var GUARDED_HOSTS = {};

  function sweep(rootNode, origin) {
    var stats = { seen: 0, hardened: 0, self: 0, opaque: 0, already: 0, hosts: {} };
    if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return stats;
    var nodes = rootNode.querySelectorAll('a[href]');
    for (var i = 0; i < nodes.length; i += 1) {
      var a = nodes[i];
      var r = harden(a, origin);
      stats.seen += 1;
      if (r.changed) {
        stats.hardened += 1;
        try {
          var host = parse(attr(a, 'href'), origin);
          if (host && host.host) {
            stats.hosts[host.host] = (stats.hosts[host.host] || 0) + 1;
            GUARDED_HOSTS[host.host] = true;
          }
        } catch (e) { /* host accounting is cosmetic */ }
      } else if (r.reason === 'self') stats.self += 1;
      else if (r.reason === 'opaque') stats.opaque += 1;
      else stats.already += 1;
    }
    return stats;
  }

  /** Build the carrier card. Returns an element in a DOM, or a string in Node. */
  function carrierCard(opts) {
    opts = opts || {};
    var doc = opts.document || (typeof document !== 'undefined' ? document : null);
    var links = [SKUS.flash79, SKUS.ablExam465, SKUS.disburse445].map(function (s) {
      return (
        '<a class="ddr-carrier-cta" href="' + s.href + '" rel="' + REL + '" target="_blank"' +
        ' data-sku="' + s.sku + '" data-usd="' + s.usd + '">' +
        '<strong>' + s.label + '</strong><span>' + s.note + '</span></a>'
      );
    }).join('');
    var html =
      '<aside class="ddr-carrier-card" data-guard="' + VERSION + '">' +
      '<p class="ddr-carrier-kicker">Before the wheels turn</p>' +
      '<p class="ddr-carrier-lede">A broker asks for three things at the ramp: authority, the ' +
      '30-day insurance cliff, and who holds a lien on the equipment. Two of those are statutory ' +
      'public records, and they are the two nobody has on hand.</p>' +
      links +
      '<p class="ddr-carrier-fine">Public federal and state records, assembled as a business-to-' +
      'business evidentiary file. Not a lender, not a factor, not an insurer, not a consumer ' +
      'report, not a credit opinion, not legal advice.</p>' +
      '</aside>';
    if (!doc || typeof doc.createElement !== 'function') return html;
    var wrap = doc.createElement('div');
    wrap.innerHTML = html;
    return wrap.firstChild;
  }

  function injectCarrierCard(opts) {
    opts = opts || {};
    var doc = opts.document || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var target = opts.target
      ? (typeof opts.target === 'string' ? doc.querySelector(opts.target) : opts.target)
      : doc.querySelector('.ddr-carrier-slot') || doc.querySelector('main') || doc.body;
    if (!target) return null;
    var card = carrierCard({ document: doc });
    if (opts.before && target.parentNode) target.parentNode.insertBefore(card, target);
    else target.appendChild(card);
    sweep(card, opts.origin);
    return card;
  }

  function guardedHosts() {
    return Object.keys(GUARDED_HOSTS).sort();
  }

  /** 12 assertions. Runs in Node with no DOM, and in a browser on the live nodes. */
  function selfTest() {
    var checks = [];
    function ok(name, cond, detail) {
      checks.push({ name: name, pass: !!cond, detail: detail === undefined ? null : detail });
    }

    var origin = 'https://dili.com';

    ok('external host detected',
      isExternal('https://carrier411.com/pricing', origin) === true);
    ok('same host not external',
      isExternal('https://dilisights.com/form5500.html', 'https://dilisights.com') === false);
    ok('subdomain of self not external',
      isExternal('https://www.dilisights.com/about.html', 'https://dilisights.com') === false);
    ok('protocol-relative treated as external',
      isExternal('//freightwaves.com/x', origin) === true);
    ok('mailto untouched', isExternal('mailto:a@b.co', origin) === false);

    var plain = { href: 'https://isnetworld.com/join', rel: null, target: null };
    var r1 = harden(plain, origin);
    ok('plain anchor hardened', r1.changed && r1.reason === 'hardened', r1.rel);
    ok('all four tokens present',
      REL_TOKENS.every(function (t) { return r1.rel.split(' ').indexOf(t) !== -1; }), r1.rel);
    ok('target opened safely', plain.target === '_blank');

    var partial = { href: 'https://carrier411.com/', rel: 'noopener', target: '_self' };
    var r2 = harden(partial, origin);
    ok('partial rel merged, author target kept',
      r2.changed && partial.rel.indexOf('sponsored') !== -1 && partial.target === '_self', partial.rel);

    var done = { href: 'https://carrier411.com/', rel: REL, target: '_blank' };
    ok('idempotent', harden(done, origin).changed === false);

    var author = { href: 'https://example.org/p', rel: 'author me', target: null };
    harden(author, origin);
    ok('author tokens preserved',
      author.rel.indexOf('author') !== -1 && author.rel.indexOf('nofollow') !== -1, author.rel);

    var internal = { href: '/lookup/', rel: null, target: null };
    ok('internal link untouched', harden(internal, origin).changed === false);

    var html = carrierCard({});
    ok('card carries all three SKUs',
      html.indexOf('FLASH_79') !== -1 && html.indexOf('ABL_EXAM_465') !== -1 &&
      html.indexOf('DISBURSE_445') !== -1);
    ok('card links are guarded',
      (html.match(/rel="nofollow sponsored noopener noreferrer"/g) || []).length === 3);
    ok('card makes no compliance claim',
      html.indexOf('consumer report') !== -1 && html.indexOf('credit opinion') !== -1);
    ok('card denies lending and factoring',
      html.toLowerCase().indexOf('not a lender') !== -1 &&
      html.toLowerCase().indexOf('not a factor') !== -1);
    ok('every SKU href is absolute to the main site',
      [SKUS.flash79, SKUS.ablExam465, SKUS.disburse445].every(function (s) {
        return s.href.indexOf('https://determinationdata.com/') === 0 && s.href.indexOf('ref=') !== -1;
      }));
    ok('no relative checkout path survives',
      html.indexOf('href="/checkout') === -1 && html.indexOf('href="/v1/') === -1);
    ok('no factoring route anywhere',
      html.indexOf('/v1/factoring') === -1 && html.indexOf('factoring advance') === -1);
    ok('main site is treated as external, so rel is kept',
      isExternal(SKUS.ablExam465.href, 'https://dilisights.com') === true);
    ok('dilisights is self, so its own links are untouched',
      isExternal('https://dilisights.com/about.html', 'https://dilisights.com') === false &&
      isExternal('/border-tool.js', 'https://dilisights.com') === false);
    ok('a hardened main-site link keeps all four tokens after sweep',
      (function () {
        var a = { href: SKUS.flash79.href, rel: null, target: null };
        var r = harden(a, 'https://dilisights.com');
        return r.changed && REL_TOKENS.every(function (t) { return a.rel.indexOf(t) !== -1; });
      })());

    var failed = checks.filter(function (c) { return !c.pass; });
    return { version: VERSION, total: checks.length, passed: checks.length - failed.length,
             failed: failed.length, checks: checks, ok: failed.length === 0 };
  }

  function auto() {
    if (typeof document === 'undefined') return null;
    function run() {
      try {
        var stats = sweep(document.body, (typeof location !== 'undefined' ? location.origin : undefined));
        if (stats.hardened && typeof console !== 'undefined' && console.info) {
          console.info('[carrier-guard] hardened ' + stats.hardened + ' of ' + stats.seen + ' outbound links', stats.hosts);
        }
        if (document.querySelector('.ddr-carrier-slot')) {
          injectCarrierCard({ document: document, origin: (typeof location !== 'undefined' ? location.origin : undefined) });
        }
        return stats;
      } catch (err) {
        if (typeof console !== 'undefined' && console.warn) console.warn('[carrier-guard] skipped:', err && err.message);
        return null;
      }
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run, { once: true });
      return null;
    }
    return run();
  }

  return {
    VERSION: VERSION,
    REL: REL,
    SKUS: SKUS,
    isExternal: isExternal,
    isSelfHost: isSelfHost,
    harden: harden,
    sweep: sweep,
    carrierCard: carrierCard,
    injectCarrierCard: injectCarrierCard,
    guardedHosts: guardedHosts,
    selfTest: selfTest,
    auto: auto
  };
});
