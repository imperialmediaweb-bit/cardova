import multer from 'multer';
import { AppError } from './errorHandler';

/** Image types browsers show, with the extension each is stored under. SVG can carry scripts, so it is out. */
export const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

/** Accepts one image of up to 5 MB, kept in memory until it is stored. */
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_EXTENSIONS[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new AppError('Use a JPG, PNG, WebP, GIF or AVIF image', 400));
    }
  },
});
