import { Injectable } from '@nestjs/common';

/** The time, from one place, so tests can move it forward. */
@Injectable()
export class Clock {
  now() {
    return new Date();
  }
}
