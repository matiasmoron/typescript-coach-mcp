import { startServer } from '#core/server';

startServer().catch((err) => {
  console.error('[MCP] Failed to start:', err);
  process.exit(1);
});
