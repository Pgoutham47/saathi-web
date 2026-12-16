/**
 * Settings the API refuses to start with in production (NODE_ENV=production), and settings it only warns about.
 * Checked once in main.ts before the app is created, so a bad deploy fails at once instead of half-working.
 * The full list of settings is in docs/PRODUCTION.md.
 */
type Env = Record<string, string | undefined>;

export interface ConfigCheck {
  /** The API must not start. */
  errors: string[];
  /** Starts, but someone should look. */
  warnings: string[];
}

const isLocal = (host: string) => /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(host);

export function checkProductionConfig(env: Env): ConfigCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (env.NODE_ENV !== 'production') return { errors, warnings };

  // Codes and texts must reach the real phone; "log" shows sign-in codes to whoever asks.
  if (env.OTP_DELIVERY !== 'sms') errors.push('OTP_DELIVERY must be "sms" in production ("log" shows sign-in codes to the caller).');
  if (env.SMS_DELIVERY !== 'provider') errors.push('SMS_DELIVERY must be "provider" in production ("log" sends nothing and writes texts to the log).');

  if (!env.OTP_SECRET || env.OTP_SECRET.length < 32) errors.push('OTP_SECRET must be set (at least 32 characters).');
  if (!env.DOCUMENT_KEY || Buffer.from(env.DOCUMENT_KEY, 'base64').length !== 32) errors.push('DOCUMENT_KEY must be 32 random bytes, base64 (openssl rand -base64 32).');
  if (env.DOCUMENT_KEY && env.OTP_SECRET && env.DOCUMENT_KEY === env.OTP_SECRET) errors.push('DOCUMENT_KEY and OTP_SECRET must be different secrets.');
  if (!env.DATABASE_URL) errors.push('DATABASE_URL must be set.');

  const origins = (env.WEB_ORIGIN ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  if (!origins.length) errors.push('WEB_ORIGIN must be set to the public https address of the web app.');
  for (const origin of origins) {
    let url: URL | null = null;
    try {
      url = new URL(origin);
    } catch {
      errors.push(`WEB_ORIGIN "${origin}" is not an address.`);
    }
    if (url && (url.protocol !== 'https:' || isLocal(url.hostname))) errors.push(`WEB_ORIGIN "${origin}" must be a public https address.`);
  }

  // The privacy notice names a contact for complaints (DPDP Rules: contact of the person who answers questions).
  if (!env.GRIEVANCE_EMAIL) errors.push('GRIEVANCE_EMAIL must be set: the privacy notice shows it.');

  // Sending answers or document photos to Claude sends personal data outside India. It must be a deliberate choice.
  if (env.AGENT_MODE !== 'claude' && env.AGENT_MODE !== 'scripted') errors.push('AGENT_MODE must be set to "claude" or "scripted" in production (Claude sends answers outside India).');
  if (env.DOCUMENT_READER !== 'claude' && env.DOCUMENT_READER !== 'none') errors.push('DOCUMENT_READER must be set to "claude" or "none" in production (Claude sends document photos outside India).');
  if (env.TEAM_MODE !== 'claude' && env.TEAM_MODE !== 'off') errors.push('TEAM_MODE must be set to "claude" or "off" in production (the agent team sends applications outside India).');
  if (env.TEAM_PHOTOS && env.TEAM_PHOTOS !== 'claude' && env.TEAM_PHOTOS !== 'none') errors.push('TEAM_PHOTOS must be "claude" or "none".');
  const claudeOn = env.AGENT_MODE === 'claude' || env.DOCUMENT_READER === 'claude' || env.TEAM_MODE === 'claude';
  if (claudeOn && !env.ANTHROPIC_API_KEY) errors.push('AGENT_MODE, DOCUMENT_READER or TEAM_MODE is "claude" but ANTHROPIC_API_KEY is not set.');
  // RBI digital lending: loan data processed outside India must be deleted there within 24 hours. Anthropic's standard
  // terms keep API data longer, so Claude may only be on once zero data retention (and a data processing agreement) is in writing.
  if (claudeOn && env.ANTHROPIC_ZDR !== 'yes') {
    errors.push('Claude is on (AGENT_MODE, DOCUMENT_READER or TEAM_MODE) but ANTHROPIC_ZDR is not "yes": set it only once zero data retention and a data processing agreement with Anthropic are signed.');
  }

  if (env.SEED_FAKE_DATABASES) errors.push('SEED_FAKE_DATABASES must not be set in production.');
  if (env.STAFF_PASSWORD) warnings.push('STAFF_PASSWORD is set in the environment; remove it after creating staff accounts.');

  if (!env.OBSERVE_APP_KEY) warnings.push('OBSERVE_APP_KEY is not set: no errors, traces or logs reach NestJS Observe (run `npx @nestjs/observe link`).');
  if (!env.INCOME_TRUSTED_CERTS) warnings.push('INCOME_TRUSTED_CERTS is not set: signed bank statements count as "signed, issuer not checked" (Medium trust).');
  if (env.DATABASE_URL && !/sslmode=(require|verify-ca|verify-full)/.test(env.DATABASE_URL) && !/@(localhost|127\.0\.0\.1|db|postgres)[:/]/.test(env.DATABASE_URL)) {
    warnings.push('DATABASE_URL has no sslmode: the connection to a separate database server is not encrypted.');
  }
  if (env.TRUST_PROXY_HOPS && !/^\d$/.test(env.TRUST_PROXY_HOPS)) errors.push('TRUST_PROXY_HOPS must be a number of proxies (0-9).');
  return { errors, warnings };
}

/** Number of proxies in front of the API that set X-Forwarded-For (rate limits use the address they report). */
export const trustProxyHops = (env: Env = process.env) => (env.TRUST_PROXY_HOPS && /^\d$/.test(env.TRUST_PROXY_HOPS) ? Number(env.TRUST_PROXY_HOPS) : 1);
