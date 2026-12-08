import type { HealthResponse } from '@ownpulse/schemas';
import Fastify from 'fastify';

export function buildApp() {
  const app = Fastify();
  app.get('/health', async (): Promise<HealthResponse> => ({ status: 'ok' }));
  return app;
}
