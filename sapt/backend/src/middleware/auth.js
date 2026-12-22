import crypto from 'node:crypto';
import { pool } from '../config/db.js';

export async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ')
      ? header.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({
        message: 'Authentication required.'
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const [rows] = await pool.execute(
      `SELECT sessions.session_id, sessions.user_id, users.email
       FROM sessions
       JOIN users ON users.user_id = sessions.user_id
       WHERE sessions.token_hash = ?
         AND sessions.expires_at > ?
       LIMIT 1`,
      [tokenHash, Math.floor(Date.now() / 1000)]
    );

    if (!rows.length) {
      return res.status(401).json({
        message: 'Session expired. Please log in again.'
      });
    }

    const session = rows[0];

    const newExpiry = Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60);

    await pool.execute(
      `UPDATE sessions
       SET expires_at = ?,
           last_used_at = CURRENT_TIMESTAMP
       WHERE session_id = ?`,
      [newExpiry, session.session_id]
    );

    req.user = {
      userId: session.user_id,
      email: session.email
    };

    req.sessionTokenHash = tokenHash;

    next();
  } catch (error) {
    next(error);
  }
}