/**
 * Image Upload Middleware using Multer (Memory Storage)
 * Compatible with Vercel Serverless Functions (4 MB max limit).
 */
const multer = require('multer');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (fits safely inside Vercel's 4.5 MB body limit)

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error('Invalid image format. Only JPG, PNG, and WEBP files are allowed.');
    err.statusCode = 400;
    cb(err, false);
  }
};

const uploadSingleImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
}).single('image');

/**
 * Wrapper that returns clean JSON errors for Multer upload issues.
 */
function handleImageUpload(req, res, next) {
  uploadSingleImage(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Image file is too large. Maximum allowed size is 4 MB.',
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || 'Image upload failed.',
      });
    }
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || 'Invalid image upload.',
    });
  });
}

module.exports = { handleImageUpload, ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES };
