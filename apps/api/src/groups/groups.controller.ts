import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import type { z } from 'zod';
import { accountKey } from '../auth/throttle.js';
import type { User } from '../users/user.js';
import { GroupsService } from './groups.service.js';
import { groupSchema, groupUpdateSchema, helperPhoneSchema, memberCodeSchema, memberVerifySchema, type GroupBody, type GroupUpdateBody } from './groups.schemas.js';

/** SHGs and group enterprises: set up by the leader, then applied for in the normal steps while acting for the group. */
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get('federations')
  federations() {
    return this.groups.listFederations().then((federations) => ({ federations }));
  }

  @Get()
  mine(@CurrentUser() user: User) {
    return this.groups.listMine(user);
  }

  @Post()
  create(@CurrentUser() user: User, @Body({ schema: groupSchema }) body: GroupBody) {
    return this.groups.create(user, body);
  }

  @Get(':id')
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.groups.get(user, id);
  }

  @Put(':id')
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: groupUpdateSchema }) body: GroupUpdateBody) {
    return this.groups.update(user, id, body);
  }

  /** Start working on the group's application: the applicant screens then show the group. */
  /** The leader closes the group and its data is erased (like "delete my data" for the group). */
  @Delete(':id')
  @HttpCode(200)
  close(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.groups.close(user, id);
  }

  @Post(':id/act')
  @HttpCode(200)
  act(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.groups.act(user, id);
  }

  /** A code to the member's own phone: her yes to her details being shared with the lender. */
  @Post(':id/members/:memberId/consent/code')
  @HttpCode(202)
  @Throttle({ default: { limit: 10, ttl: minutes(15) }, account: { limit: 3, ttl: minutes(15), getTracker: accountKey } })
  memberCode(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body({ schema: memberCodeSchema }) body: z.infer<typeof memberCodeSchema>,
  ) {
    return this.groups.sendMemberCode(user, id, memberId, body.phone);
  }

  @Post(':id/members/:memberId/consent/verify')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: minutes(15) } })
  memberVerify(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body({ schema: memberVerifySchema }) body: z.infer<typeof memberVerifySchema>,
  ) {
    return this.groups.verifyMemberCode(user, id, memberId, body.phone, body.code);
  }

  /** The leader lets a helper (already registered by a federation) work on the group's application. */
  @Post(':id/helpers')
  @HttpCode(200)
  addHelper(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: helperPhoneSchema }) body: z.infer<typeof helperPhoneSchema>) {
    return this.groups.addHelper(user, id, body.phone);
  }

  @Delete(':id/helpers/:linkId')
  removeHelper(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Param('linkId', ParseUUIDPipe) linkId: string) {
    return this.groups.removeHelper(user, id, linkId);
  }
}
