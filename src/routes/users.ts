import { Router, Request, Response } from 'express';
import pool from '../db/pool';

const router = Router();

// Create or update user (upsert from device sync)
router.post('/', async (req: Request, res: Response) => {
  const { id, full_name, nickname, avatar_config, age, school } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO users (id, full_name, nickname, avatar_config, age, school)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         nickname = EXCLUDED.nickname,
         avatar_config = EXCLUDED.avatar_config,
         age = EXCLUDED.age,
         school = EXCLUDED.school,
         updated_at = NOW()
       RETURNING *`,
      [id, full_name, nickname, avatar_config, age, school]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to sync user' });
  }
});

// Get user by id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

export default router;
