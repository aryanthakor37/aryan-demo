const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ApiError = require('../utils/ApiError');

// Ensure uploads folder directory exists
const UPLOADS_DIR = path.join(__dirname, '../uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Storage configurations mapping physical names to high-entropy strings
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  },
});

// File extensions blocklist to prevent malware uploads
const extensionBlocklist = ['.exe', '.sh', '.bat', '.cmd', '.com', '.msi', '.bin', '.vbs', '.js', '.vbe'];

/**
 * Filter validation callback checking file names against blocklist extensions.
 */
const fileFilter = (req, file, cb) => {
  const fileExt = path.extname(file.originalname).toLowerCase();
  
  if (extensionBlocklist.includes(fileExt)) {
    return cb(
      new ApiError(
        400,
        `Security Exception: File type [${fileExt}] is blocked to prevent execution vectors.`
      ),
      false
    );
  }
  
  cb(null, true);
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MegaBytes file sizes caps
  },
});

module.exports = {
  uploadSingle: upload.single('file'),
  uploadMultiple: upload.array('files', 10), // Limit multi-upload array to 10 files per query
};
