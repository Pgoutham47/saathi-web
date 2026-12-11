import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller.js';
import { ReportsRepository } from './reports.repository.js';
import { ReportsService } from './reports.service.js';

/**
 * Phase 7: admin reports, the monthly fairness report, the calibration report and the public summary on /score.
 * The monthly job's @Cron runs through the ScheduleModule.forRoot() that AgentTasksModule already registers (it is global).
 */
@Module({
  controllers: [ReportsController],
  providers: [ReportsRepository, ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
