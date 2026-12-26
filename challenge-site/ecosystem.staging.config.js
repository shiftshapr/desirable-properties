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
const styleCheckEnv = loadStyleCheckEnv('staging');

/** Must match canopi metawebInternal opsSecretOk (not neo4j hermes secret). */
function loadCanopiOpsSecret(role = 'prod') {
  const filePath =
    role === 'staging' ? '/home/ubuntu/canopi-staging/.env' : '/home/ubuntu/canopi-prod/.env';
  return loadDotenvValue(filePath, 'METAWEB_OPS_SECRET') || localEnv.METAWEB_OPS_SECRET || '';
}

const canopiOpsSecretStaging = loadCanopiOpsSecret('staging');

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
      name: 'desirableproperties-staging',
      cwd: '/home/ubuntu/desirable-properties/challenge-site',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3006 -H 127.0.0.1',
      env: {
        NODE_ENV: 'production',
        DP_ENV: 'staging',
        NEXT_DIST_DIR: '.next-staging',
        PORT: '3006',
        // Staging sandbox: DEV Gov Hub so Review → Promote → Publish never touches prod.
        GOVHUB_BASE_URL: localEnv.GOVHUB_BASE_URL_STAGING || 'https://dev.interfacehub.net',
        GOVHUB_INTERNAL_BASE_URL: localEnv.GOVHUB_INTERNAL_BASE_URL_STAGING || 'http://127.0.0.1:8001',
        GOVHUB_METAWEB_LAYER_ID: '22d90c89-2783-4726-a8b6-220dca505402',
        ONCHAIN_ADMIN_EMAILS: 'bridgitdao@gmail.com,daveed@bridgit.io',
        // Pad votes live on Gov Hub (handoff/specs/pad-votes-govhub-api.md); the admin proxy reads with this email.
        PAD_VOTES_GOVHUB_ADMIN_EMAIL: localEnv.PAD_VOTES_GOVHUB_ADMIN_EMAIL || '',
        HERMES_CHAT_URL: 'http://127.0.0.1:8790',
        CANOPI_API_BASE:
          localEnv.CANOPI_API_BASE_STAGING || localEnv.CANOPI_API_BASE || 'http://127.0.0.1:3003',
        AUTH_SESSION_SECRET: localEnv.AUTH_SESSION_SECRET || '',
        HERMES_CHAT_SECRET: hermesSharedSecret,
        METAWEB_OPS_SECRET: canopiOpsSecretStaging,
        METAWEB_GOVHUB_INTERNAL_SECRET:
          localEnv.METAWEB_GOVHUB_INTERNAL_SECRET || localEnv.DP_AUTH_HANDOFF_SECRET || '',
        DP_AUTH_HANDOFF_SECRET: localEnv.DP_AUTH_HANDOFF_SECRET || '',
        DP_SUPPORT_OPS_SECRET: localEnv.DP_SUPPORT_OPS_SECRET || canopiOpsSecretStaging || '',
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
        DP_PUBLIC_BASE:
          localEnv.DP_PUBLIC_BASE_STAGING
          || 'https://staging.desirableproperties.org',
        DP_BOOK_BASE_URL:
          localEnv.DP_BOOK_BASE_URL_STAGING
          || 'https://staging.book.desirableproperties.org',
        DP_COLLAB_ENABLED: 'true',
        // Listening workspace (meeting record, Phase 1): on for staging only. src/lib/listening/flag.ts.
        DP_LISTENING_WORKSPACE: 'on',
        // Meeting pads (/pads/meetings/[slug]) preview: on for staging only. src/lib/meeting-pads/flag.ts.
        MEETING_PADS_PREVIEW: 'on',
        // Separate staging Postgres (snapshot of prod) so staging evals/events stay out of prod.
        DP_DATABASE_URL: localEnv.DP_DATABASE_URL_STAGING || '',
        DATABASE_URL: localEnv.DP_DATABASE_URL_STAGING || '',
        // Web3Auth Sapphire Devnet client ID for STAGING. Public, not a secret, and fixed
        // per environment, so it lives here instead of the .env.local that prod and staging
        // share on one checkout (production has its own ID). Do not read it from localEnv:
        // that file can only hold one value. The app throws if this is ever unset.
        WEB3AUTH_CLIENT_ID_DEVNET: 'BL4DIH0p1zqK3qT6GfVIL4V7YIuIlo5po89t5CgkyxnhRYAZOHg4Gs3huxO63UFloj9uJ9LRkbD8n8Ha3FhR2a4',
      },
      max_memory_restart: '512M',
    },
  ],
};
