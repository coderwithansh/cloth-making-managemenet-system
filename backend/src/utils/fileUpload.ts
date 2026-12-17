import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { AppError } from '../middleware/errorHandler';

const uploadDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, '../../../uploads');

const paymentProofDir = path.join(uploadDir, 'payment-proof');

// Ensure upload directories exist
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(paymentProofDir)) {
  fs.mkdirSync(paymentProofDir, { recursive: true });
}

function buildUniqueFilename(originalname: string): string {
  const ext = path.extname(originalname).toLowerCase();
  const sanitizedBase = path
    .basename(originalname, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 30);
  const randomToken = crypto.randomBytes(6).toString('hex');
  const uniqueSuffix = `${Date.now()}-${randomToken}`;
  return `${sanitizedBase}-${uniqueSuffix}${ext}`;
}

// Storage configuration with collision-resistant unique naming
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, buildUniqueFilename(file.originalname));
  },
});

const paymentProofStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, paymentProofDir);
  },
  filename: (req, file, cb) => {
    cb(null, buildUniqueFilename(file.originalname));
  },
});

// Strict MIME type and extension validator
const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
const allowedImageExts = ['.jpg', '.jpeg', '.png', '.webp'];

const fileFilter = (
  req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimeTypes.includes(file.mimetype.toLowerCase()) && allowedImageExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        `Unsupported file type "${file.mimetype}". Only JPEG, PNG, and WebP images are allowed.`,
        400
      )
    );
  }
};

const maxFileSizeMB = Number(process.env.UPLOAD_MAX_SIZE_MB) || 5;

export const uploadDesignImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxFileSizeMB * 1024 * 1024,
    files: 10, // Maximum 10 images per design upload batch
  },
});

export const uploadPaymentScreenshot = multer({
  storage: paymentProofStorage,
  fileFilter,
  limits: {
    fileSize: maxFileSizeMB * 1024 * 1024,
    files: 1, // Single payment screenshot per transaction
  },
});

const allowedSpreadsheetMimes = [
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/plain',
  'application/csv',
];

const spreadsheetFilter = (
  req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const isAllowedExt = ['.csv', '.xlsx', '.xls'].includes(ext);
  const isAllowedMime = allowedSpreadsheetMimes.includes(file.mimetype.toLowerCase());

  if (isAllowedExt || isAllowedMime) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        `Unsupported spreadsheet format "${file.originalname}". Only .csv and .xlsx files are accepted.`,
        400
      )
    );
  }
};

export const uploadSpreadsheet = multer({
  storage,
  fileFilter: spreadsheetFilter,
  limits: {
    fileSize: maxFileSizeMB * 1024 * 1024,
    files: 1,
  },
});
