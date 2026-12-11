import type { NestExpressApplication } from '@nestjs/platform-express';
import { webOrigins } from './app.module.js';
import { trustProxyHops } from './config/production.js';

/** Security settings shared by the server and the end-to-end tests. */
export function configureApp(app: NestExpressApplication) {
  // The web app calls the API through its own origin (Next.js rewrites /api), so no CORS is needed.
  app.enableCsrfProtection({ trustedOrigins: webOrigins() });
  app.useSecurityHeaders();
  // Behind one proxy (the web app's rewrite, or Caddy in production), so rate limits see the client's address.
  // TRUST_PROXY_HOPS: how many proxies that set X-Forwarded-For sit in front (default 1). Too high lets callers fake their address.
  app.set('trust proxy', trustProxyHops());
  app.enableShutdownHooks();
  return app;
}
