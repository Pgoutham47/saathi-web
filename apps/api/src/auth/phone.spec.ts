import { normalizePhone } from './phone.js';

describe('normalizePhone', () => {
  it.each([
    ['9845012345', '+919845012345'],
    ['+91 98450 12345', '+919845012345'],
    ['919845012345', '+919845012345'],
    ['09845012345', '+919845012345'],
    ['98450-12345', '+919845012345'],
    ['6000000000', '+916000000000'],
  ])('accepts %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));

  it.each(['5845012345', '984501234', '98450123456', '+1 9845012345', 'abcdefghij', ''])('refuses %s', (input) =>
    expect(normalizePhone(input)).toBeNull(),
  );
});
