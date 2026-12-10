'use strict';

const multer = require('multer');
const { ApiError } = require('../utils/http');

function notFound(req, res) {
  res.status(404).json({ success: false, error: { message: 'The requested resource was not found.' } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong.';

  if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE'
      ? 'That file is too large. The maximum upload size is limited.'
      : 'The upload could not be processed.';
  }

  if (err.code === 'ER_DUP_ENTRY') {
    status = 409;
    message = 'A record with those details already exists.';
  }

  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    status = 409;
    message = 'That action conflicts with related records.';
  }

  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error('[skillproof] Unhandled error:', err);
    message = 'An unexpected server error occurred. Please try again.';
  }

  if (req.path.startsWith('/api/')) {
    return res.status(status).json({
      success: false,
      error: {
        message,
        ...(err.details ? { fields: err.details } : {})
      }
    });
  }

  if (status === 404) return res.status(404).sendFile(require('path').join(__dirname, '..', '..', 'frontend', '404.html'));
  return res.status(status).send('Server error');
}

module.exports = { notFound, errorHandler, ApiError };
