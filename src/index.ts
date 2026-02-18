import { Hono } from 'hono';
import { cors } from 'hono/cors';

type Bindings = {
  DB: D1Database;
  ADMIN_PASSWORD: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('/api/*', cors());

// Admin login
app.post('/api/admin/login', async (c) => {
  const { password } = await c.req.json();
  if (password === c.env.ADMIN_PASSWORD) {
    return c.json({ success: true });
  }
  return c.json({ success: false, error: 'Invalid password' }, 401);
});

// Create poll (admin only)
app.post('/api/polls', async (c) => {
  const { password, title, description, options } = await c.req.json();

  if (password !== c.env.ADMIN_PASSWORD) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  if (!title || !options || options.length < 2) {
    return c.json({ error: 'Invalid poll data' }, 400);
  }

  const result = await c.env.DB.prepare('INSERT INTO polls (title, description) VALUES (?, ?)')
    .bind(title, description || '')
    .run();
  const pollId = result.meta.last_row_id;

  for (const optionText of options) {
    await c.env.DB.prepare('INSERT INTO options (poll_id, text) VALUES (?, ?)')
      .bind(pollId, optionText)
      .run();
  }

  return c.json({ success: true, pollId });
});

// Get all polls with options
app.get('/api/polls', async (c) => {
  const { results: rows } = await c.env.DB.prepare(`
    SELECT 
      p.id, p.title, p.description, p.created_at,
      o.id as option_id, o.text as option_text, o.votes
    FROM polls p
    LEFT JOIN options o ON p.id = o.poll_id
    ORDER BY p.created_at DESC, o.id ASC
  `).all();

  const polls: Record<number, any> = {};
  for (const row of rows as any[]) {
    if (!polls[row.id]) {
      polls[row.id] = {
        id: row.id,
        title: row.title,
        description: row.description,
        created_at: row.created_at,
        options: [],
      };
    }
    if (row.option_id) {
      polls[row.id].options.push({
        id: row.option_id,
        text: row.option_text,
        votes: row.votes,
      });
    }
  }

  return c.json(Object.values(polls));
});

// Check if session has voted
app.get('/api/polls/:pollId/voted/:sessionId', async (c) => {
  const { pollId, sessionId } = c.req.param();
  const { results } = await c.env.DB.prepare('SELECT id FROM votes WHERE poll_id = ? AND session_id = ?')
    .bind(pollId, sessionId)
    .all();
  return c.json({ voted: results.length > 0 });
});

// Submit vote
app.post('/api/polls/:pollId/vote', async (c) => {
  const { pollId } = c.req.param();
  const { optionId, sessionId } = await c.req.json();

  if (!sessionId) {
    return c.json({ error: 'Session ID required' }, 400);
  }

  const { results } = await c.env.DB.prepare('SELECT id FROM votes WHERE poll_id = ? AND session_id = ?')
    .bind(pollId, sessionId)
    .all();

  if (results.length > 0) {
    return c.json({ error: 'Already voted' }, 400);
  }

  await c.env.DB.prepare('INSERT INTO votes (poll_id, session_id) VALUES (?, ?)')
    .bind(pollId, sessionId)
    .run();
  await c.env.DB.prepare('UPDATE options SET votes = votes + 1 WHERE id = ?')
    .bind(optionId)
    .run();

  return c.json({ success: true });
});

// Delete poll (admin only)
app.delete('/api/polls/:pollId', async (c) => {
  const { pollId } = c.req.param();
  const { password } = await c.req.json();

  if (password !== c.env.ADMIN_PASSWORD) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  await c.env.DB.prepare('DELETE FROM options WHERE poll_id = ?').bind(pollId).run();
  await c.env.DB.prepare('DELETE FROM votes WHERE poll_id = ?').bind(pollId).run();
  await c.env.DB.prepare('DELETE FROM polls WHERE id = ?').bind(pollId).run();

  return c.json({ success: true });
});

export default app;
