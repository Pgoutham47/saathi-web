import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** GET /health: is the API up, and can it reach the database? */
@Public()
@Controller('health')
export class HealthController {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  @Get()
  async check() {
    try {
      await this.db.execute(sql`select 1`);
      return { ok: true, database: 'up' };
    } catch {
      throw new ServiceUnavailableException({ ok: false, database: 'down' });
    }
  }
}
