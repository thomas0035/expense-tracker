import express, { type ErrorRequestHandler } from 'express';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { api } from './routes';
import { dbPath } from './db';

const PORT = Number(process.env.PORT) || 3001;
const distDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use('/api', api);

// After `vite build`, serve the React app from the same port.
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => res.sendFile(resolve(distDir, 'index.html')));
}

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large' });
  }
  // Safety net: a DB CHECK constraint caught something validation missed.
  if (typeof err?.code === 'string' && err.code.startsWith('SQLITE_CONSTRAINT')) {
    return res.status(400).json({ error: 'Invalid expense data' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
};
app.use(errorHandler);

const server = app.listen(PORT, () => {
  console.log(`Expense tracker API on http://localhost:${PORT}`);
  console.log(`Database: ${dbPath}`);
  if (existsSync(distDir)) console.log(`Open http://localhost:${PORT} in your browser`);
});
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the other process or run with PORT=<other port>.`);
    process.exit(1);
  }
  throw err;
});
