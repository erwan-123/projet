import multer from "multer";
import type { Request } from "express";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const storage = multer.memoryStorage();

function fileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) {
  if (!ALLOWED_MIME_TYPES[file.mimetype]) {
    cb(new Error("Format d'image non autorisé (JPEG, PNG ou WEBP uniquement)."));
    return;
  }
  cb(null, true);
}

export const uploadPhotoAnnonce = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

export function getExtensionFromMime(mimeType: string): string {
  return ALLOWED_MIME_TYPES[mimeType] ?? ".jpg";
}