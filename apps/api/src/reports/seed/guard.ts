/**
 * When the fake-data seed may run. Never by default, never in production, and only on a database whose name says it is a
 * test or development database (or one named in SEED_FAKE_DATABASES).
 */
export function seedRefusal(env: Record<string, string | undefined>, args: string[]): string | null {
  if (env.NODE_ENV === 'production') return 'NODE_ENV is production: fake data is never loaded there.';
  if (!args.includes('--yes-fake-data')) return 'Add --yes-fake-data to confirm you want clearly fake test applications in this database.';
  const url = env.DATABASE_URL;
  if (!url) return 'DATABASE_URL is not set.';
  let name: string;
  try {
    name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  } catch {
    return 'DATABASE_URL is not a valid URL.';
  }
  const allowed = (env.SEED_FAKE_DATABASES ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!/(^|_)(test|dev)(_|$)|_test|_dev/i.test(name) && !allowed.includes(name)) {
    return `Database "${name}" does not look like a test or development database. Use one whose name contains "test" or "dev", or list it in SEED_FAKE_DATABASES.`;
  }
  return null;
}

export function argValue(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
