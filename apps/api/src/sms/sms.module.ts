import { Module } from '@nestjs/common';
import { ConsentModule } from '../consent/consent.module.js';
import { chooseSmsSender, SMS_SENDER } from './sms-sender.js';
import { SmsService } from './sms.service.js';

@Module({
  imports: [ConsentModule],
  providers: [SmsService, { provide: SMS_SENDER, useFactory: chooseSmsSender }],
  exports: [SmsService],
})
export class SmsModule {}
