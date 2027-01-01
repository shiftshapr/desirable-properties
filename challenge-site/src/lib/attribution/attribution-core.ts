/**
 * How people arrive: the message tag (?ref=<channel>-<mmdd>-<message>, see ~/handoff/dp-ref-tracking/README.md; pad
 * invites use ?ref=inv-<channel>) and any Canopi referral on the link. Pure (no runtime imports beyond the invite ref
 * parser), so scripts/attribution.test.mjs drives it directly and middleware.ts can run it on the edge.
 *
 * Canopi's referral contract (canopi docs/referral-attribution/SIGNUP_PARAMS.md, routes/share.js) puts on links:
 *   ref_token (or canopi_ref_token)  signed share token "<base64url payload>.<base64url hmac>", kept verbatim
 *   canopi_ref, or ref=<uuid>        the referrer's Canopi user id (unsigned; a UUID only). A UUID in ?ref= is a
 *                                    referrer; a slug in ?ref= is our message tag. They never mix.
 *   ch, utm_source / utm_medium / utm_campaign   (utm_content is the referrer's account id on profile links: not kept)
 * and embed links carry an embed instance code, referralCode=ref_<hex>: it names an embed, not a person.
 * Canopi's sign-in (POST /api/auth/web3auth) takes { canopiId, referralCode, refToken, ref, referral }: a valid refToken
 * wins over ref, and only a brand-new account records either. That is the one record of who referred someone, for every
 * site (withoutReferrer below). Our own share links: personal-link.ts.
 *
 * The cookie (dp_arrival, first-party, 30 days, SameSite=Lax, HttpOnly) holds only these values and two timestamps:
 * nothing about the visitor. A tag names a message, never a person.
 */
import { parseRef as parseInviteRef } from '@/lib/pads/pad-invite-core';

export const ARRIVAL_COOKIE = 'dp_arrival';
export const ARRIVAL_MAX_AGE_S = 30 * 24 * 3600;

export type Arrival = {
  v: 1;
  /** First message tag seen, and when (ISO). */
  ft: string | null;
  fa: string | null;
  /** Latest message tag seen, and when. */
  lt: string | null;
  la: string | null;
  /** Canopi referral: embed instance code (ref_..., first seen wins); the sender as a signed share token and/or a
   *  Canopi account UUID (the last link that names a person wins, as on Canopi). */
  rc: string | null;
  rt: string | null;
  rr: string | null;
  /** Canopi share channel and utm fields that came with that referral. */
  ch: string | null;
  us: string | null;
  um: string | null;
  uc: string | null;
  /** When the cookie was first written. */
  at: string;
};

export type Touch = {
  tag: string | null;
  referralCode: string | null;
  refToken: string | null;
  /** Referrer's Canopi user UUID. */
  referrer: string | null;
  channel: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
};

const TAG_RE = /^([a-z]{1,6})-(\d{2})(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGACY_CODE_RE = /^ref_[a-z0-9_]{4,40}$/i;
const CODE_RE = /^[A-Za-z0-9_-]{3,64}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{8,700}\.[A-Za-z0-9_-]{8,100}$/;
const WORD_RE = /^[A-Za-z0-9_.-]{1,40}$/;

/** A message tag (em-1122-closes, wa-1122-lastcall, inv-email), lower-cased, or null. */
export function parseTag(raw: unknown): string | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s || s.length > 48) return null;
  if (parseInviteRef(s)) return s;
  const m = TAG_RE.exec(s);
  if (!m) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return s;
}

/** A Canopi embed instance code (ref_<hex>, ref_dp_book_7f3e or another short code), or null. Never a UUID. */
export function parseReferralCode(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s || UUID_RE.test(s)) return null;
  return CODE_RE.test(s) ? s : null;
}

/** A referrer's Canopi user id (a UUID, any case; stored lower-cased), or null. */
export function parseReferrer(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  return UUID_RE.test(s) ? s.toLowerCase() : null;
}

export function parseRefToken(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  return TOKEN_RE.test(s) ? s : null;
}

function word(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  return WORD_RE.test(s) ? s.toLowerCase() : null;
}

type Params = { get(name: string): string | null };

/** What a landing URL's query says, or null when it carries nothing we keep. */
export function touchFromParams(params: Params): Touch | null {
  // ?ref= is shared: a slug is our message tag, a UUID is a Canopi referrer, ref_... is an embed code.
  const rawRef = params.get('ref');
  const tag = parseTag(rawRef);
  const refAsReferrer = tag ? null : parseReferrer(rawRef);
  const refAsCode = !tag && rawRef && LEGACY_CODE_RE.test(rawRef.trim()) ? rawRef : null;
  const referralCode = parseReferralCode(params.get('referralCode') ?? params.get('referral_code') ?? refAsCode);
  const refToken = parseRefToken(params.get('canopi_ref_token') ?? params.get('ref_token'));
  const referrer = parseReferrer(params.get('canopi_ref')) ?? refAsReferrer;
  if (!tag && !referralCode && !refToken && !referrer) return null;
  const fromCanopi = Boolean(referralCode || refToken || referrer);
  return {
    tag,
    referralCode,
    refToken,
    referrer,
    channel: fromCanopi ? word(params.get('ch')) : null,
    utmSource: fromCanopi ? word(params.get('utm_source')) : null,
    utmMedium: fromCanopi ? word(params.get('utm_medium')) : null,
    utmCampaign: fromCanopi ? word(params.get('utm_campaign')) : null,
  };
}

/**
 * The cookie after a touch: first tag kept, last tag replaced. The last link that names a person wins, and a link that
 * names nobody never drops the person (Canopi's rule, app/lib/referralLink.ts). The first embed code is kept.
 */
export function mergeArrival(prev: Arrival | null, touch: Touch, now: Date): Arrival {
  const at = now.toISOString();
  const base: Arrival = prev ?? { v: 1, ft: null, fa: null, lt: null, la: null, rc: null, rt: null, rr: null, ch: null, us: null, um: null, uc: null, at };
  const next: Arrival = { ...base };
  if (touch.tag) {
    if (!next.ft) {
      next.ft = touch.tag;
      next.fa = at;
    }
    next.lt = touch.tag;
    next.la = at;
  }
  const hadReferral = Boolean(next.rc || next.rt || next.rr);
  const namesPerson = Boolean(touch.refToken || touch.referrer);
  if (touch.referralCode && !next.rc) next.rc = touch.referralCode;
  if (namesPerson) {
    // Together: an older sender's token would otherwise win over the new sender's id.
    next.rt = touch.refToken;
    next.rr = touch.referrer;
  }
  if (namesPerson || (!hadReferral && touch.referralCode)) {
    next.ch = touch.channel;
    next.us = touch.utmSource;
    next.um = touch.utmMedium;
    next.uc = touch.utmCampaign;
  }
  return next;
}

export function encodeArrival(a: Arrival): string {
  return encodeURIComponent(JSON.stringify(a));
}

const isoOrNull = (v: unknown): string | null => {
  if (typeof v !== 'string' || v.length > 40) return null;
  return Number.isNaN(Date.parse(v)) ? null : v;
};

/** Reads the cookie back, re-checking every field (it is client-held). Null when missing or unreadable. */
export function decodeArrival(raw: string | null | undefined): Arrival | null {
  if (!raw || raw.length > 3000) return null;
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(decodeURIComponent(raw));
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object' || obj.v !== 1) return null;
  const a: Arrival = {
    v: 1,
    ft: parseTag(obj.ft),
    fa: isoOrNull(obj.fa),
    lt: parseTag(obj.lt),
    la: isoOrNull(obj.la),
    rc: parseReferralCode(obj.rc),
    rt: parseRefToken(obj.rt),
    rr: parseReferrer(obj.rr),
    ch: word(obj.ch),
    us: word(obj.us),
    um: word(obj.um),
    uc: word(obj.uc),
    at: isoOrNull(obj.at) || new Date(0).toISOString(),
  };
  if (!a.ft && !a.lt && !a.rc && !a.rt && !a.rr) return null;
  return a;
}

/**
 * The referral as one short label for counting, the person first (as Canopi decides it): "token:<first 12 chars of
 * the token's signature>" (one label per share; the token itself stays out of the table and the readout), else
 * "referrer:<Canopi user UUID>", else the embed code.
 */
export function referralLabel(a: Pick<Arrival, 'rc' | 'rt' | 'rr'> | null): string | null {
  if (!a) return null;
  if (a.rt) return `token:${a.rt.split('.')[1].slice(0, 12)}`;
  if (a.rr) return `referrer:${a.rr}`;
  if (a.rc) return a.rc;
  return null;
}

/** The row stored with a first ballot submission (dp_ballot_vote_attribution). */
export type VoteAttribution = {
  firstRef: string | null;
  lastRef: string | null;
  referralCode: string | null;
  referralChannel: string | null;
  utmCampaign: string | null;
  landedAt: string | null;
};

export function voteAttribution(a: Arrival | null): VoteAttribution {
  return {
    firstRef: a?.ft ?? null,
    lastRef: a?.lt ?? null,
    referralCode: referralLabel(a),
    referralChannel: a?.ch ?? null,
    utmCampaign: a?.uc ?? null,
    landedAt: a ? a.fa || a.at : null,
  };
}

/**
 * Extra fields for Canopi's POST /api/auth/web3auth (SIGNUP_PARAMS.md): the embed instance and its code, the signed
 * token verbatim and the referrer UUID. Canopi prefers a valid token over ref, and records them for new accounts only.
 * When a person sent them, our community on Canopi is credited beside that person (canopi services/referralLinkService.js).
 */
export type CanopiSignupFields = {
  canopiId: string;
  referralCode?: string;
  refToken?: string;
  ref?: string;
  referral?: { place: 'community'; community: string };
};

export function canopiSignupFields(a: Arrival | null, canopiId: string, communityId?: string): CanopiSignupFields {
  const out: CanopiSignupFields = { canopiId };
  if (a?.rc) out.referralCode = a.rc;
  if (a?.rt) out.refToken = a.rt;
  if (a?.rr) out.ref = a.rr;
  if (communityId && (a?.rt || a?.rr)) out.referral = { place: 'community', community: communityId };
  return out;
}

/**
 * The same arrival without whoever sent it. One person is referred once across the ecosystem (Daveed, 2027-01-01): someone
 * already in Canopi cannot be referred to us (Canopi credits new accounts only), nor can someone who already had a Gov Hub
 * account and only now gets a Canopi one by signing in here.
 */
export function withoutReferrer(a: Arrival | null): Arrival | null {
  return a && { ...a, rt: null, rr: null };
}
