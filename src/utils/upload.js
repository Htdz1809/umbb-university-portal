const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');

const uploadsDir = path.join(config.rootDir, 'public', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const allowedTypes = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (req, file, cb) => {
    const randomName = Date.now() + '-' + crypto.randomBytes(8).toString('hex');
    cb(null, 'announcement-' + randomName + allowedTypes[file.mimetype]);
  },
});

function fileFilter(req, file, cb) {
  if (allowedTypes[file.mimetype]) {
    cb(null, true);
  } else {
    cb(new Error('Only PNG, JPG and WebP images are allowed.'));
  }
}

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 8 * 1024 * 1024 },
});

function uploadImage(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        req.uploadError = 'Image must be smaller than 8MB.';
      } else {
        req.uploadError = err.message;
      }
    }
    next();
  });
}

function deleteImage(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;

  const filePath = path.join(uploadsDir, path.basename(imageUrl));
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

module.exports = { uploadsDir, uploadImage, deleteImage };
