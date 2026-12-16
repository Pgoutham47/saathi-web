import { checkProductionConfig, trustProxyHops } from './production.js';

const good = {
  NODE_ENV: 'production',
  OTP_DELIVERY: 'sms',
  SMS_DELIVERY: 'provider',
  OTP_SECRET: 'x'.repeat(40),
  DOCUMENT_KEY: Buffer.alloc(32, 7).toString('base64'),
  DATABASE_URL: 'postgres://saathi:pw@db.internal:5432/saathi?sslmode=require',
  WEB_ORIGIN: 'https://saathi.example.in',
  GRIEVANCE_EMAIL: 'grievance@example.in',
  AGENT_MODE: 'scripted',
  DOCUMENT_READER: 'none',
  TEAM_MODE: 'off',
  OBSERVE_APP_KEY: 'k',
  INCOME_TRUSTED_CERTS: '/etc/saathi/banks.pem',
};

describe('production config check', () => {
  it('passes a complete production config', () => {
    expect(checkProductionConfig(good)).toEqual({ errors: [], warnings: [] });
  });

  it('checks nothing outside production', () => {
    expect(checkProductionConfig({ OTP_DELIVERY: 'log' }).errors).toEqual([]);
  });

  it('refuses log delivery of sign-in codes and texts', () => {
    const { errors } = checkProductionConfig({ ...good, OTP_DELIVERY: 'log', SMS_DELIVERY: undefined });
    expect(errors.join('\n')).toMatch(/OTP_DELIVERY/);
    expect(errors.join('\n')).toMatch(/SMS_DELIVERY/);
  });

  it('refuses missing or weak secrets and a reused secret', () => {
    expect(checkProductionConfig({ ...good, DOCUMENT_KEY: undefined }).errors.join()).toMatch(/DOCUMENT_KEY/);
    expect(checkProductionConfig({ ...good, DOCUMENT_KEY: 'c2hvcnQ=' }).errors.join()).toMatch(/DOCUMENT_KEY/);
    expect(checkProductionConfig({ ...good, OTP_SECRET: 'short' }).errors.join()).toMatch(/OTP_SECRET/);
    const same = Buffer.alloc(33, 1).toString('base64');
    expect(checkProductionConfig({ ...good, OTP_SECRET: same, DOCUMENT_KEY: same }).errors.join()).toMatch(/OTP_SECRET|DOCUMENT_KEY/);
  });

  it('wants a public https web address', () => {
    expect(checkProductionConfig({ ...good, WEB_ORIGIN: 'http://saathi.example.in' }).errors).toHaveLength(1);
    expect(checkProductionConfig({ ...good, WEB_ORIGIN: 'https://localhost:3100' }).errors).toHaveLength(1);
    expect(checkProductionConfig({ ...good, WEB_ORIGIN: undefined }).errors).toHaveLength(1);
  });

  it('makes sending data to Claude a deliberate choice, with a key', () => {
    expect(checkProductionConfig({ ...good, AGENT_MODE: undefined }).errors.join()).toMatch(/AGENT_MODE/);
    expect(checkProductionConfig({ ...good, DOCUMENT_READER: undefined }).errors.join()).toMatch(/DOCUMENT_READER/);
    expect(checkProductionConfig({ ...good, AGENT_MODE: 'claude' }).errors.join()).toMatch(/ANTHROPIC_API_KEY/);
    expect(checkProductionConfig({ ...good, AGENT_MODE: 'claude', ANTHROPIC_API_KEY: 'k', ANTHROPIC_ZDR: 'yes' }).errors).toEqual([]);
  });

  it('keeps Claude off until zero data retention is signed, and needs TEAM_MODE set on purpose', () => {
    expect(checkProductionConfig({ ...good, TEAM_MODE: undefined }).errors.join()).toMatch(/TEAM_MODE/);
    expect(checkProductionConfig({ ...good, TEAM_PHOTOS: 'yes' }).errors.join()).toMatch(/TEAM_PHOTOS/);
    for (const on of [{ AGENT_MODE: 'claude' }, { DOCUMENT_READER: 'claude' }, { TEAM_MODE: 'claude' }]) {
      expect(checkProductionConfig({ ...good, ...on, ANTHROPIC_API_KEY: 'k' }).errors.join()).toMatch(/ANTHROPIC_ZDR/);
      expect(checkProductionConfig({ ...good, ...on, ANTHROPIC_API_KEY: 'k', ANTHROPIC_ZDR: 'yes' }).errors).toEqual([]);
    }
  });

  it('needs the grievance contact and refuses the fake-data switch', () => {
    expect(checkProductionConfig({ ...good, GRIEVANCE_EMAIL: '' }).errors.join()).toMatch(/GRIEVANCE_EMAIL/);
    expect(checkProductionConfig({ ...good, SEED_FAKE_DATABASES: 'saathi' }).errors.join()).toMatch(/SEED_FAKE_DATABASES/);
  });

  it('warns about missing monitoring, bank certificates and an unencrypted database link', () => {
    const { errors, warnings } = checkProductionConfig({ ...good, OBSERVE_APP_KEY: undefined, INCOME_TRUSTED_CERTS: undefined, DATABASE_URL: 'postgres://u:p@10.0.0.5:5432/saathi' });
    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(3);
  });

  it('reads the number of proxies in front of the API', () => {
    expect(trustProxyHops({})).toBe(1);
    expect(trustProxyHops({ TRUST_PROXY_HOPS: '2' })).toBe(2);
    expect(trustProxyHops({ TRUST_PROXY_HOPS: 'true' })).toBe(1);
  });
});
