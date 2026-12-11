import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('reports the database as up when a query works', async () => {
    const db = { execute: vi.fn().mockResolvedValue([]) };
    await expect(new HealthController(db as never).check()).resolves.toEqual({ ok: true, database: 'up' });
  });

  it('answers 503 when the database cannot be reached', async () => {
    const db = { execute: vi.fn().mockRejectedValue(new Error('connection refused')) };
    await expect(new HealthController(db as never).check()).rejects.toMatchObject({ status: 503 });
  });
});
