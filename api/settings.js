import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);

export default async function handler(req, res) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});

    if (req.method === 'GET') {
      const rows = await sql`
        select
          id,
          couple_name,
          to_char(start_date, 'YYYY-MM-DD') as start_date,
          hero_title,
          hero_subtitle
        from public.album_settings
        where id = 1
      `;
      return res.status(200).json(rows[0] || null);
    }

    if (req.method === 'PATCH') {
      const rows = await sql`
        insert into public.album_settings (id, couple_name, start_date, hero_title, hero_subtitle)
        values (1, ${body.couple_name}, ${body.start_date}, ${body.hero_title}, ${body.hero_subtitle})
        on conflict (id) do update set
          couple_name = excluded.couple_name,
          start_date = excluded.start_date,
          hero_title = excluded.hero_title,
          hero_subtitle = excluded.hero_subtitle
        returning
          id, couple_name, to_char(start_date, 'YYYY-MM-DD') as start_date, hero_title, hero_subtitle
      `;
      return res.status(200).json(rows[0]);
    }

    return res.status(405).json({ error: 'Method tidak didukung' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
}
