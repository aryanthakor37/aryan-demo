const { body, validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Common request validation result handler.
 * Evaluates the results of the express-validator checks.
 * If validation fails, dispatches an ApiError with status 400.
 */
const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    return next(new ApiError(400, 'Payload validation checks failed.', formattedErrors));
  }
  next();
};

// Registration validations checks rules
const registerRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Operator identity signature is required.')
    .isLength({ min: 2 })
    .withMessage('Operator identity must contain at least 2 characters.'),
  
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Decryption email coordinates are required.')
    .isEmail()
    .withMessage('Invalid email credentials layout.')
    .normalizeEmail(),

  body('password')
    .trim()
    .notEmpty()
    .withMessage('Master security passphrase is required.')
    .isLength({ min: 8 })
    .withMessage('Passphrase must span at least 8 elements.'),
];

// Login validations checks rules
const loginRules = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Decryption email is required.')
    .isEmail()
    .withMessage('Please specify valid email coordinate paths.'),
    
  body('password')
    .trim()
    .notEmpty()
    .withMessage('Passphrase cipher is required.'),
];

// Profile modifications checks rules
const profileUpdateRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Operator identity signature is required.')
    .isLength({ min: 2 })
    .withMessage('Operator identity must contain at least 2 characters.'),
];

// Passphrase changes checks rules
const passwordUpdateRules = [
  body('currentPassword')
    .trim()
    .notEmpty()
    .withMessage('Current passphrase cipher is required.'),

  body('newPassword')
    .trim()
    .notEmpty()
    .withMessage('New passphrase cipher is required.')
    .isLength({ min: 8 })
    .withMessage('New passphrase must span at least 8 elements.'),
];

// Reset password overrides checks rules
const passwordResetRules = [
  body('password')
    .trim()
    .notEmpty()
    .withMessage('Passphrase cipher is required.')
    .isLength({ min: 8 })
    .withMessage('Passphrase must span at least 8 elements.'),
];

module.exports = {
  validateRequest,
  validateRegister: [registerRules, validateRequest],
  validateLogin: [loginRules, validateRequest],
  validateProfileUpdate: [profileUpdateRules, validateRequest],
  validatePasswordUpdate: [passwordUpdateRules, validateRequest],
  validatePasswordReset: [passwordResetRules, validateRequest],
};
