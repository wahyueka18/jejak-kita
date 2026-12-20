import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);

export default async function handler(req, res) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const id = req.query.id;

    if (req.method === 'GET') {
      const rows = await sql`
        select
          id,
          title,
          to_char(event_date, 'YYYY-MM-DD') as event_date,
          category,
          location,
          author,
          story,
          photo_url,
          photos,
          is_favorite,
          created_at
        from public.kenangan
        order by event_date asc, created_at asc
      `;
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const photoList = Array.isArray(body.photos) ? body.photos : [];
      const rows = await sql`
        insert into public.kenangan (
          title, event_date, category, location, author, story, photo_url, photos, is_favorite
        )
        values (
          ${body.title || ''},
          ${body.event_date},
          ${body.category || 'Kencan'},
          ${body.location || ''},
          ${body.author || ''},
          ${body.story || ''},
          ${body.photo_url || ''},
          ${JSON.stringify(photoList)}::jsonb,
          false
        )
        returning
          id, title, to_char(event_date, 'YYYY-MM-DD') as event_date,
          category, location, author, story, photo_url, photos, is_favorite, created_at
      `;
      return res.status(201).json(rows[0]);
    }

    if (req.method === 'PATCH' && id) {
      if (typeof body.is_favorite === 'boolean' && body.title === undefined) {
        const rows = await sql`
          update public.kenangan
          set is_favorite = ${body.is_favorite}
          where id = ${id}
          returning id, is_favorite
        `;
        return res.status(200).json(rows[0] || { ok: true });
      }

      const photoList = Array.isArray(body.photos) ? body.photos : [];
      const rows = await sql`
        update public.kenangan
        set
          title = ${body.title || ''},
          event_date = ${body.event_date},
          category = ${body.category || 'Kencan'},
          location = ${body.location || ''},
          author = ${body.author || ''},
          story = ${body.story || ''},
          photo_url = ${body.photo_url || ''},
          photos = ${JSON.stringify(photoList)}::jsonb
        where id = ${id}
        returning
          id, title, to_char(event_date, 'YYYY-MM-DD') as event_date,
          category, location, author, story, photo_url, photos, is_favorite, created_at
      `;
      return res.status(200).json(rows[0]);
    }

    if (req.method === 'DELETE' && id) {
      await sql`delete from public.kenangan where id = ${id}`;
      return res.status(200).json({ deleted: true });
    }

    return res.status(405).json({ error: 'Method tidak didukung' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
}
