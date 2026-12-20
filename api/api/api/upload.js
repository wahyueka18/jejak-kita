import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method tidak didukung' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    if (!body.dataUrl) {
      return res.status(400).json({ error: 'Foto tidak ditemukan' });
    }
    const result = await cloudinary.uploader.upload(body.dataUrl, {
      folder: 'jejak-kita',
      resource_type: 'image'
    });
    return res.status(200).json({ url: result.secure_url });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Gagal upload foto ke Cloudinary' });
  }
}
