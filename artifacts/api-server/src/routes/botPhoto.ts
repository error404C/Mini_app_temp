import { Router } from "express";

const router = Router();

let cachedPhotoUrl: string | null = null;
let cacheExpiry = 0;

router.get("/bot-photo", async (_req, res) => {
  try {
    const now = Date.now();
    if (cachedPhotoUrl && now < cacheExpiry) {
      return res.json({ url: cachedPhotoUrl });
    }

    const token = process.env.BOT_TOKEN;
    if (!token) return res.json({ url: null });

    const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const meData = await meRes.json() as any;
    if (!meData.ok) return res.json({ url: null });

    const botId = meData.result.id;

    const photosRes = await fetch(`https://api.telegram.org/bot${token}/getUserProfilePhotos?user_id=${botId}&limit=1`);
    const photosData = await photosRes.json() as any;

    if (!photosData.ok || !photosData.result?.photos?.length) {
      return res.json({ url: null });
    }

    const photos = photosData.result.photos[0];
    const fileId = photos[photos.length - 1].file_id;

    const fileRes = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${fileId}`);
    const fileData = await fileRes.json() as any;
    if (!fileData.ok) return res.json({ url: null });

    const filePath = fileData.result.file_path;
    const photoUrl = `https://api.telegram.org/file/bot${token}/${filePath}`;

    cachedPhotoUrl = photoUrl;
    cacheExpiry = now + 60 * 60 * 1000;

    return res.json({ url: photoUrl });
  } catch {
    return res.json({ url: null });
  }
});

export default router;
