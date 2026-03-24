import { Router, Request, Response } from 'express';
import pool from '../db/pool';

const router = Router();

// Bulk sync endpoint — receives all local data from the device
// Uses last-write-wins with server timestamps as authority
router.post('/push', async (req: Request, res: Response) => {
  const { user_id, progress, keystroke_logs, game_scores } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Sync progress (upsert, keep best stars)
    if (progress?.length) {
      for (const p of progress) {
        await client.query(
          `INSERT INTO progress (user_id, lesson_id, completed, stars, accuracy, wpm, completed_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (user_id, lesson_id) DO UPDATE SET
             completed = CASE WHEN EXCLUDED.stars > progress.stars THEN EXCLUDED.completed ELSE progress.completed END,
             stars = GREATEST(progress.stars, EXCLUDED.stars),
             accuracy = CASE WHEN EXCLUDED.stars > progress.stars THEN EXCLUDED.accuracy ELSE progress.accuracy END,
             wpm = GREATEST(progress.wpm, EXCLUDED.wpm),
             completed_at = CASE WHEN EXCLUDED.stars > progress.stars THEN EXCLUDED.completed_at ELSE progress.completed_at END,
             updated_at = NOW()`,
          [user_id, p.lesson_id, p.completed, p.stars, p.accuracy, p.wpm, p.completed_at]
        );
      }
    }

    // Append keystroke logs (write-only, no conflicts)
    if (keystroke_logs?.length) {
      const values = keystroke_logs.map((_: any, i: number) => {
        const offset = i * 7;
        return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`;
      }).join(',');
      const params = keystroke_logs.flatMap((l: any) => [
        l.session_id, user_id, l.lesson_id, l.expected_char, l.pressed_char, l.timestamp, l.delay_ms,
      ]);
      await client.query(
        `INSERT INTO keystroke_logs (session_id, user_id, lesson_id, expected_char, pressed_char, timestamp, delay_ms) VALUES ${values}`,
        params
      );
    }

    // Append game scores
    if (game_scores?.length) {
      for (const g of game_scores) {
        await client.query(
          `INSERT INTO game_scores (user_id, game_type, score, accuracy, wpm, played_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [user_id, g.game_type, g.score, g.accuracy, g.wpm, g.played_at]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Sync failed' });
  } finally {
    client.release();
  }
});

// Pull — get all server data for a user (for restoring from remote)
router.get('/pull/:userId', async (req: Request, res: Response) => {
  const { userId } = req.params;
  try {
    const [progress, gameScores] = await Promise.all([
      pool.query('SELECT * FROM progress WHERE user_id = $1', [userId]),
      pool.query('SELECT * FROM game_scores WHERE user_id = $1 ORDER BY played_at DESC LIMIT 100', [userId]),
    ]);
    res.json({
      progress: progress.rows,
      game_scores: gameScores.rows,
    });
  } catch (err) {
    res.status(500).json({ error: 'Pull failed' });
  }
});

export default router;
