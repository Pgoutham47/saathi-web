import { chooseSmsSender, LogSmsSender, ProviderSmsSender } from './sms-sender.js';

describe('chooseSmsSender', () => {
  it('writes texts to the log in development', () => {
    expect(chooseSmsSender({})).toBeInstanceOf(LogSmsSender);
    expect(chooseSmsSender({ SMS_DELIVERY: 'log' })).toBeInstanceOf(LogSmsSender);
  });

  it('uses the provider when asked', () => {
    expect(chooseSmsSender({ SMS_DELIVERY: 'provider', NODE_ENV: 'production' })).toBeInstanceOf(ProviderSmsSender);
  });

  it('refuses log delivery in production', () => {
    expect(() => chooseSmsSender({ NODE_ENV: 'production' })).toThrow(/refused in production/);
    expect(() => chooseSmsSender({ SMS_DELIVERY: 'log', NODE_ENV: 'production' })).toThrow(/refused in production/);
  });
});
