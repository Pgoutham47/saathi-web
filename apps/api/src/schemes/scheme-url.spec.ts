import { CATALOG } from './catalog/index.js';
import { schemeDataSchema, webUrl } from './scheme.schema.js';

describe('links in the scheme catalog', () => {
  it('accepts only http and https web addresses', () => {
    expect(webUrl.safeParse('https://www.myscheme.gov.in/schemes/prerana').success).toBe(true);
    expect(webUrl.safeParse('javascript:alert(1)').success).toBe(false);
    expect(webUrl.safeParse('javascript://x.gov.in/%0aalert(1)').success).toBe(false);
    expect(webUrl.safeParse('data:text/html,hi').success).toBe(false);
  });

  it('still accepts every researched scheme', () => {
    for (const scheme of CATALOG) expect(schemeDataSchema.safeParse(scheme).success, scheme.id).toBe(true);
  });
});
