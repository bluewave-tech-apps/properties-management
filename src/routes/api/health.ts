import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () =>
        Response.json(
          {
            status: 'ok',
            uptime: Math.floor(process.uptime()),
            timestamp: new Date().toISOString(),
          },
          {
            status: 200,
            headers: { 'Cache-Control': 'no-store' },
          },
        ),
    },
  },
})
