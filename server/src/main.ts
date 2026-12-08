import { buildApp } from './app.ts';

// Loopback by default: only the reverse proxy in front may reach the app.
await buildApp().listen({ host: process.env.HOST ?? '127.0.0.1', port: Number(process.env.PORT ?? 3000) });
