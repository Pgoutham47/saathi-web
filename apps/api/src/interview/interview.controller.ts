import { Body, Controller, Delete, Get, HttpCode, Logger, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { LENDER_TYPES } from '../db/schema.js';
import type { User } from '../users/user.js';
import { InterviewService } from './interview.service.js';

const answerSchema = z.object({ fact: z.string().max(40), value: z.union([z.string().max(500), z.number(), z.boolean()]) });
const messageSchema = z.object({ text: z.string().trim().min(1).max(1000) });
const loanSchema = z.object({
  lenderType: z.enum(LENDER_TYPES),
  amount: z.number().int().positive().max(100_000_000),
  /** Interest as the applicant says it: 3 (per month) or 24 (per year). */
  ratePercent: z.number().min(0).max(100),
  ratePeriod: z.enum(['month', 'year']),
});
const choiceSchema = z.object({ path: z.enum(['scheme', 'bank_loan']), schemeId: z.string().max(60).optional() });

/** The applicant's side: the interview, results and choice. */
@Controller('applications')
export class InterviewController {
  private readonly logger = new Logger(InterviewController.name);

  constructor(private readonly interview: InterviewService) {}

  @Get('current')
  async current(@CurrentUser() user: User) {
    return { current: await this.interview.current(user) };
  }

  @Post()
  @HttpCode(200)
  start(@CurrentUser() user: User) {
    return this.interview.start(user);
  }

  @Get(':id')
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.interview.get(id, user);
  }

  @Post(':id/answer')
  @HttpCode(200)
  answer(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: answerSchema }) body: z.infer<typeof answerSchema>) {
    return this.interview.answer(id, user, body.fact, body.value);
  }

  /** Typed messages go to the language model when it is on: limited per person. */
  @Post(':id/message')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: minutes(1) } })
  message(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: messageSchema }) body: z.infer<typeof messageSchema>) {
    return this.interview.message(id, user, body.text);
  }

  /** The same message, answered as it is written (see `stream`). */
  @Post(':id/message/stream')
  @Throttle({ default: { limit: 20, ttl: minutes(1) } })
  messageStream(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: messageSchema }) body: z.infer<typeof messageSchema>,
    @Res() res: Response,
  ) {
    return this.stream(res, (onText) => this.interview.message(id, user, body.text, onText));
  }

  /** The same answer; after the last question the results are explained as they are written. */
  @Post(':id/answer/stream')
  answerStream(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: answerSchema }) body: z.infer<typeof answerSchema>,
    @Res() res: Response,
  ) {
    return this.stream(res, (onText) => this.interview.answer(id, user, body.fact, body.value, onText));
  }

  /**
   * One JSON object per line: {"text"} with the reply so far, then {"view"} as the plain route returns it, or {"error"}.
   * Nothing is written until there is something to say, so a refused request still gets its normal status.
   */
  private async stream(res: Response, work: (onText: (soFar: string) => void) => Promise<unknown>) {
    const write = (line: object) => {
      if (res.destroyed) return;
      if (!res.headersSent) {
        // no-transform: a compressing proxy would hold the words back until the end.
        res.status(200).set({ 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' });
      }
      res.write(`${JSON.stringify(line)}\n`);
    };
    try {
      write({ view: await work((text) => write({ text })) });
    } catch (error) {
      if (!res.headersSent) throw error;
      this.logger.error(error);
      write({ error: true });
    }
    res.end();
  }

  @Post(':id/loans')
  addLoan(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: loanSchema }) body: z.infer<typeof loanSchema>) {
    return this.interview.addLoan(id, user, {
      lenderType: body.lenderType,
      amount: body.amount,
      rateBasisPoints: Math.round(body.ratePercent * 100),
      ratePeriod: body.ratePeriod,
    });
  }

  @Delete(':id/loans/:loanId')
  removeLoan(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Param('loanId', ParseUUIDPipe) loanId: string) {
    return this.interview.removeLoan(id, user, loanId);
  }

  @Get(':id/results')
  results(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.interview.results(id, user);
  }

  @Post(':id/choice')
  @HttpCode(200)
  choose(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: choiceSchema }) body: z.infer<typeof choiceSchema>) {
    return this.interview.choose(id, user, body.path, body.schemeId);
  }
}
