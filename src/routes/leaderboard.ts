import { Router, Request, Response } from 'express';
import pool from '../db/pool';

const router = Router();

// Get leaderboard (top scores)
router.get('/', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT l.*, u.nickname, u.avatar_config
       FROM leaderboard l
       JOIN users u ON u.id = l.user_id
       ORDER BY l.score DESC
       LIMIT 50`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

// Submit score
router.post('/', async (req: Request, res: Response) => {
  const { user_id, test_id, score } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO leaderboard (user_id, test_id, score, synced)
       VALUES ($1, $2, $3, TRUE)
       RETURNING *`,
      [user_id, test_id, score]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit score' });
  }
});

export default router;
