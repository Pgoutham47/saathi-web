import { Logger } from '@nestjs/common';

/** Sends one text message. Drivers: `log` (development: written to the log, nothing leaves the server) and `provider`. */
export interface SmsSender {
  readonly driver: 'log' | 'provider';
  send(to: string, text: string): Promise<{ ref: string }>;
}

export const SMS_SENDER = Symbol('SMS_SENDER');

/** The phone number as it may appear in a log: the last 4 digits only. */
export const maskPhone = (phone: string) => `••••••${phone.slice(-4)}`;

/** Development: the message is written to the log (phone masked) and kept in memory for tests. Nothing is sent. */
export class LogSmsSender implements SmsSender {
  readonly driver = 'log' as const;
  readonly outbox: { to: string; text: string; at: Date }[] = [];
  private readonly logger = new Logger('SMS');
  private count = 0;

  send(to: string, text: string) {
    this.outbox.push({ to, text, at: new Date() });
    this.logger.log(`SMS (not sent, SMS_DELIVERY=log) to ${maskPhone(to)}: ${text}`);
    return Promise.resolve({ ref: `log-${++this.count}` });
  }
}

/**
 * A real SMS gateway (with DLT-registered templates, as Indian rules require). Not built yet: it refuses to send,
 * so nothing goes out by mistake. Fill in `send` when a provider is chosen.
 */
export class ProviderSmsSender implements SmsSender {
  readonly driver = 'provider' as const;

  send(): Promise<{ ref: string }> {
    return Promise.reject(new Error('No SMS provider is set up yet. Use SMS_DELIVERY=log for development.'));
  }
}

/** SMS_DELIVERY=log (the default) or provider. In production `log` is refused: texts would silently go nowhere. */
export function chooseSmsSender(env: Record<string, string | undefined> = process.env): SmsSender {
  if (env.SMS_DELIVERY === 'provider') return new ProviderSmsSender();
  if (env.NODE_ENV === 'production') throw new Error('SMS_DELIVERY=log sends nothing; it is refused in production. Set SMS_DELIVERY=provider.');
  return new LogSmsSender();
}
