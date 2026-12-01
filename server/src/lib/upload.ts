import fs from "node:fs";
import path from "node:path";
import multer from "multer";

const uploadDir = path.resolve(process.env.UPLOAD_DIR || "./uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = /^\.[a-z0-9]{1,5}$/.test(ext) ? ext : "";
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
  },
});

const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export const uploadVideo = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_VIDEO_TYPES.has(file.mimetype)) {
      cb(new Error("Format vidéo non supporté (mp4, webm, mov uniquement)"));
      return;
    }
    cb(null, true);
  },
}).single("video");

// heic/heif : ce que produit un iPhone. Safari les affiche ; les autres
// navigateurs non, mais iOS convertit en JPEG à la sélection dans un champ
// accept="image/*", donc le cas reste rare et vaut mieux qu'un refus sec.
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
]);

export const uploadImage = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      cb(new Error("Format d'image non supporté (jpeg, png, webp, avif, gif)"));
      return;
    }
    cb(null, true);
  },
}).single("image");

export const uploadDirPath = uploadDir;

/*
 * Stockage durable : le disque du conteneur est effacé à chaque redéploiement
 * (sans volume Coolify, les images disparaissaient). Chaque fichier reçu est
 * donc copié dans Supabase Storage (bucket public « media ») et c'est son URL
 * publique qu'on enregistre. Sans configuration Supabase, ou si l'envoi échoue
 * (ex. vidéo au-delà de la limite du projet), on garde l'ancien chemin local.
 */
const BUCKET = "media";
let bucketReady: Promise<void> | null = null;

function supabaseHeaders(): Record<string, string> | null {
  const key = process.env.SUPABASE_SECRET_KEY;
  return process.env.SUPABASE_URL && key ? { apikey: key, Authorization: `Bearer ${key}` } : null;
}

/** Crée le bucket public une fois ; « déjà existant » n'est pas une erreur. */
function ensureBucket(headers: Record<string, string>): Promise<void> {
  bucketReady ??= fetch(`${process.env.SUPABASE_URL}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  }).then(async (res) => {
    const body = await res.text();
    if (!res.ok && !/already exists|Duplicate/i.test(body)) {
      bucketReady = null;
      throw new Error(`bucket ${res.status}: ${body}`);
    }
  });
  return bucketReady;
}

/** URL à enregistrer pour un fichier reçu par multer. */
export async function persistUpload(file: Express.Multer.File): Promise<string> {
  const localUrl = `/uploads/${file.filename}`;
  const headers = supabaseHeaders();
  if (!headers) return localUrl;
  try {
    await ensureBucket(headers);
    const res = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${file.filename}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": file.mimetype, "Cache-Control": "max-age=31536000" },
      body: await fs.openAsBlob(file.path),
    });
    if (!res.ok) throw new Error(`upload ${res.status}: ${await res.text()}`);
    await fs.promises.unlink(file.path).catch(() => {});
    return `${process.env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${file.filename}`;
  } catch (err) {
    console.error("Supabase Storage indisponible, fichier gardé en local :", err);
    return localUrl;
  }
}