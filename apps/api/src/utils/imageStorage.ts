import fs from 'fs';
import path from 'path';
import type { UploadApiOptions, UploadApiResponse } from 'cloudinary';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { IMAGE_EXTENSIONS } from '../middleware/imageUpload';

interface StoreImageOptions {
  folder: 'avatars' | 'gallery' | 'logos';
  /** File name without extension, used when images are stored on disk. */
  filename: string;
  cloudinary: UploadApiOptions;
  /** Shown to the user when the image cannot be written to disk. */
  failureMessage: string;
}

/** Stores an uploaded image on Cloudinary when configured, otherwise on disk. Returns its URL. */
export async function storeImage(
  file: Express.Multer.File,
  options: StoreImageOptions,
): Promise<string> {
  return env.CLOUDINARY_URL
    ? uploadToCloudinary(file.buffer, env.CLOUDINARY_URL, {
        folder: `cardova/${options.folder}`,
        ...options.cloudinary,
      })
    : saveToDisk(file, options);
}

async function uploadToCloudinary(
  buffer: Buffer,
  url: string,
  options: UploadApiOptions,
): Promise<string> {
  const cloudinary = (await import('cloudinary')).v2;
  cloudinary.config({ url });

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, response) => {
      if (response) resolve(response);
      else reject(error);
    });
    stream.end(buffer);
  });
  return result.secure_url;
}

function saveToDisk(file: Express.Multer.File, options: StoreImageOptions): string {
  const uploadDir = path.join(env.STORAGE_PATH, options.folder);
  fs.mkdirSync(uploadDir, { recursive: true });

  // Never the uploaded name: "photo.html" would be served as a web page.
  const filename = `${options.filename}${IMAGE_EXTENSIONS[file.mimetype] ?? '.jpg'}`;
  try {
    fs.writeFileSync(path.join(uploadDir, filename), file.buffer);
  } catch {
    throw new AppError(options.failureMessage, 500);
  }
  return `/uploads/${options.folder}/${filename}`;
}
