const fs = require('fs');
const path = require('path');

/** Load non-committed secrets from .env.local for PM2 (server only). */
function loadEnvLocal() {
  const file = path.join(__dirname, '.env.local');
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

const localEnv = loadEnvLocal();

const ESTATE_HERMES_ENV_PATHS = [
  '/home/ubuntu/neo4j-knowledge-graph/.env',
  '/home/ubuntu/metaweb-book/stripe-server/.env',
  '/home/ubuntu/canopi/.env',
];

function loadDotenvValue(filePath, key) {
  if (!fs.existsSync(filePath)) return '';
  for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    if (trimmed.slice(0, idx).trim() !== key) continue;
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  }
  return '';
}

/**
 * Style check (src/lib/style-check.server.ts) uses Canopi's model setup, and Canopi
 * calls /api/embed/style-check with CANOPI_EMBED_AI_PROXY_SECRET: read both from
 * Canopi's .env so they are configured in one place. .env.local overrides.
 */
const STYLE_CHECK_ENV_KEYS = [
  'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'MODEL_NAME', 'OPENAI_MODEL',
  'DEEPSEEK_API_KEY', 'DEEPSEEK_MODEL', 'DEEPSEEK_API_URL', 'CANOPI_EMBED_AI_PROXY_SECRET',
];
function loadStyleCheckEnv(role) {
  const canopiEnv =
    role === 'staging' ? '/home/ubuntu/canopi-staging/.env' : '/home/ubuntu/canopi-prod/.env';
  const out = {};
  for (const key of STYLE_CHECK_ENV_KEYS) {
    const value = localEnv[key] || loadDotenvValue(canopiEnv, key);
    if (value) out[key] = value;
  }
  return out;
}
const styleCheckEnv = loadStyleCheckEnv('prod');

/** Must match canopi-prod metawebInternal opsSecretOk (not neo4j hermes secret). */
function loadCanopiOpsSecret(role = 'prod') {
  const filePath =
    role === 'staging' ? '/home/ubuntu/canopi-staging/.env' : '/home/ubuntu/canopi-prod/.env';
  return loadDotenvValue(filePath, 'METAWEB_OPS_SECRET') || localEnv.METAWEB_OPS_SECRET || '';
}

const canopiOpsSecretProd = loadCanopiOpsSecret('prod');

/** Match neo4j-knowledge-graph/src/hermes/env.js secret resolution. */
function loadHermesSharedSecret() {
  for (const filePath of ESTATE_HERMES_ENV_PATHS) {
    if (!fs.existsSync(filePath)) continue;
    for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx <= 0) continue;
      const key = trimmed.slice(0, idx).trim();
      if (key !== 'HERMES_CHAT_SECRET' && key !== 'METAWEB_OPS_SECRET') continue;
      let value = trimmed.slice(idx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"'))
        || (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (value) return value;
    }
  }
  return localEnv.HERMES_CHAT_SECRET || localEnv.METAWEB_OPS_SECRET || '';
}

const hermesSharedSecret = loadHermesSharedSecret();

/** Resend keys — prefer challenge-site .env.local, then metaweb-book, then stripe-server. */
function loadResendEnv() {
  const out = {};
  const paths = [
    '/home/ubuntu/metaweb-book/.env',
    '/home/ubuntu/metaweb-book/stripe-server/.env',
  ];
  for (const filePath of paths) {
    if (!fs.existsSync(filePath)) continue;
    for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx <= 0) continue;
      const key = trimmed.slice(0, idx).trim();
      if (!key.startsWith('RESEND_')) continue;
      if (!out[key]) out[key] = trimmed.slice(idx + 1).trim();
    }
  }
  return out;
}

const resendEnv = loadResendEnv();

module.exports = {
  apps: [
    {
      name: 'desirableproperties',
      cwd: '/home/ubuntu/desirable-properties/challenge-site',
      script: 'node_modules/next/dist/bin/next',
      // Bound to loopback: nginx fronts this site, so binding 0.0.0.0 would
      // also expose it directly on the public IP without TLS or auth.
      args: 'start -p 3005 -H 127.0.0.1',
      env: {
        NODE_ENV: 'production',
        DP_ENV: 'prod',
        NEXT_DIST_DIR: '.next-prod',
        PORT: '3005',
        GOVHUB_BASE_URL: 'https://interfacehub.net',
        GOVHUB_INTERNAL_BASE_URL: 'http://127.0.0.1:8000',
        GOVHUB_METAWEB_LAYER_ID: '22d90c89-2783-4726-a8b6-220dca505402',
        ONCHAIN_ADMIN_EMAILS: 'bridgitdao@gmail.com,daveed@bridgit.io',
        // Pad votes live on Gov Hub (handoff/specs/pad-votes-govhub-api.md); the admin proxy reads with this email.
        PAD_VOTES_GOVHUB_ADMIN_EMAIL: localEnv.PAD_VOTES_GOVHUB_ADMIN_EMAIL || '',
        HERMES_CHAT_URL: 'http://127.0.0.1:8790',
        CANOPI_API_BASE: localEnv.CANOPI_API_BASE || 'http://127.0.0.1:3002',
        AUTH_SESSION_SECRET: localEnv.AUTH_SESSION_SECRET || '',
        HERMES_CHAT_SECRET: hermesSharedSecret,
        METAWEB_OPS_SECRET: canopiOpsSecretProd,
        METAWEB_GOVHUB_INTERNAL_SECRET:
          localEnv.METAWEB_GOVHUB_INTERNAL_SECRET || localEnv.DP_AUTH_HANDOFF_SECRET || '',
        DP_AUTH_HANDOFF_SECRET: localEnv.DP_AUTH_HANDOFF_SECRET || '',
        DP_SUPPORT_OPS_SECRET: localEnv.DP_SUPPORT_OPS_SECRET || canopiOpsSecretProd || '',
        ...styleCheckEnv,
        // Review tab only: Ask Deepi and the anchor check use Claude (src/lib/review-claude.server.ts).
        REVIEW_ANTHROPIC_API_KEY: localEnv.REVIEW_ANTHROPIC_API_KEY || '',
        // The owner's own requests and the automatic checks, on the owner's Claude plan through Baton
        // (src/lib/claude-plan-core.ts; written to .env.local by ops/claude-plan/setup.sh).
        REVIEW_PLAN_BATON: localEnv.REVIEW_PLAN_BATON || '',
        REVIEW_PLAN_BATON_HOME: localEnv.REVIEW_PLAN_BATON_HOME || '',
        REVIEW_PLAN_OWNER_EMAIL: localEnv.REVIEW_PLAN_OWNER_EMAIL || '',
        REVIEW_PLAN_AUTOMATIC: localEnv.REVIEW_PLAN_AUTOMATIC || '',
        REVIEW_ASK_DAILY_LIMIT: localEnv.REVIEW_ASK_DAILY_LIMIT || '',
        DP_HERMES_API_KEY: localEnv.DP_HERMES_API_KEY || hermesSharedSecret || '',
        ONCHAIN_ADMIN_SECRET: localEnv.ONCHAIN_ADMIN_SECRET || '',
        RESEND_API_KEY: localEnv.RESEND_API_KEY || resendEnv.RESEND_API_KEY || '',
        DP_SUPPORT_FROM:
          localEnv.DP_SUPPORT_FROM
          || localEnv.RESEND_FROM
          || resendEnv.RESEND_FROM
          || 'Desirable Properties <noreply@desirableproperties.org>',
        DP_PUBLIC_BASE: localEnv.DP_PUBLIC_BASE || 'https://desirableproperties.org',
        DP_COLLAB_ENABLED: 'true',
        // Listening workspace (meeting record, Phase 1): off in production; DP_ENV=prod also forces it off and its
        // schema refuses the production database. Turning it on needs a reviewed change (src/lib/listening/flag.ts).
        DP_LISTENING_WORKSPACE: 'off',
        // Meeting pads preview: off in production (DP_ENV=prod also forces it off). src/lib/meeting-pads/flag.ts.
        MEETING_PADS_PREVIEW: 'off',
        DP_DATABASE_URL:
          localEnv.DP_DATABASE_URL || localEnv.DATABASE_URL || '',
        DATABASE_URL: localEnv.DATABASE_URL || localEnv.DP_DATABASE_URL || '',
        // Web3Auth Sapphire Devnet client ID for PRODUCTION. Public, not a secret, and fixed
        // per environment, so it lives here instead of the .env.local that prod and staging
        // share on one checkout (staging has its own ID). Do not read it from localEnv:
        // that file can only hold one value. The app throws if this is ever unset.
        WEB3AUTH_CLIENT_ID_DEVNET: 'BKvRj4akAwrNHHk4UyYCC4zt9KWigdiuosCX5-idVNclsk9hPPQ4_b8grcl0JF4NhT26oLWb3O5K949SVv6lTGk',
      },
      max_memory_restart: '512M',
    },
  ],
};
