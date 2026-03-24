import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { runMigrations } from './db/migrate';
import usersRouter from './routes/users';
import syncRouter from './routes/sync';
import leaderboardRouter from './routes/leaderboard';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' })); // large payload for keystroke batch sync

// Routes
app.use('/api/users', usersRouter);
app.use('/api/sync', syncRouter);
app.use('/api/leaderboard', leaderboardRouter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

async function start() {
  await runMigrations();
  app.listen(PORT, () => {
    console.log(`TypeKids API running on port ${PORT}`);
  });
}

start().catch(console.error);
