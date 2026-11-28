import { pino, type Logger } from 'pino';
import type { AppEnv } from './env.js';

export function createLogger(env: AppEnv, enabled = true): Logger {
  return pino({
    level: !enabled ? 'silent' : env.NODE_ENV === 'production' ? 'info' : 'debug',
    redact: {
      paths: ['req.headers.cookie', 'req.headers.authorization', 'body.pin', 'req.body.pin'],
      censor: '[REDACTED]',
    },
    base: {
      service: 'truefresh-capstone-api',
      env: env.NODE_ENV,
    },
  });
}
