import { actingOf, classifyRoute, personOnly } from './acting.js';

describe('which routes run as the applicant while acting', () => {
  it.each([
    ['GET', '/applications/current', 'subject'],
    ['POST', '/applications', 'subject'],
    ['POST', '/applications/5f0c6b8e-1c1e-4a4a-9a7a-1b2c3d4e5f60/answer', 'subject'],
    ['POST', '/applications/5f0c6b8e-1c1e-4a4a-9a7a-1b2c3d4e5f60/documents', 'subject'],
    ['POST', '/applications/5f0c6b8e-1c1e-4a4a-9a7a-1b2c3d4e5f60/file/send', 'subject'],
    ['GET', '/me', 'subject'],
    ['GET', '/consent/notice', 'subject'],
  ])('%s %s → %s', (method, path, kind) => expect(classifyRoute(method, path)).toBe(kind));

  it.each([
    ['POST', '/auth/sign-out'],
    ['GET', '/helpers/clients'],
    ['POST', '/groups/abc/act'],
    ['GET', '/federation/overview'],
    ['POST', '/acting/stop'],
    ['GET', '/agent/alerts'],
  ])('%s %s stays the helper\'s own', (method, path) => expect(classifyRoute(method, path)).toBe('own'));

  it.each([
    ['DELETE', '/me'],
    ['PATCH', '/me'],
    ['GET', '/me/history'],
    ['POST', '/consent'],
    ['POST', '/consent/withdraw'],
    ['GET', '/consent/ai'],
    ['PUT', '/consent/ai'],
    ['GET', '/desk/files'],
    ['GET', '/admin/schemes'],
    ['GET', '/reports/files'],
  ])('%s %s is refused: the applicant\'s own controls stay with the applicant', (method, path) => expect(classifyRoute(method, path)).toBe('blocked'));

  it('reads the acting state from the session, and ignores anything else', () => {
    expect(actingOf({ acting: { for: 'u1', as: 'helper' } })).toEqual({ for: 'u1', as: 'helper' });
    expect(actingOf({ acting: { for: 'u1', as: 'group_leader' } })).toEqual({ for: 'u1', as: 'group_leader' });
    expect(actingOf({ acting: { for: 'u1', as: 'admin' } })).toBeNull();
    expect(actingOf({ acting: { for: 1, as: 'helper' } })).toBeNull();
    expect(actingOf(undefined)).toBeNull();
  });

  it('keeps the repayment yes with the person, even while a helper acts', () => {
    expect(personOnly('/applications/5f0c6b8e-1c1e-4a4a-9a7a-1b2c3d4e5f60/repayment-consent')).toBe(true);
    expect(personOnly('/applications/5f0c6b8e-1c1e-4a4a-9a7a-1b2c3d4e5f60/Repayment-Consent/')).toBe(true);
    expect(personOnly('/applications/5f0c6b8e-1c1e-4a4a-9a7a-1b2c3d4e5f60/requests/x/reply')).toBe(false);
  });
});
