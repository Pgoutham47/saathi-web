// Runs in each test file before the app is imported: use the test database, and dev sign-in codes.
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.OTP_DELIVERY = 'log';
process.env.OTP_SECRET ??= 'test-secret-that-is-at-least-32-characters-long';
process.env.WEB_ORIGIN ??= 'http://localhost:3100';
