const nodemailer = require('nodemailer');

/**
 * Real SMTP Email Dispatcher Utility.
 * Uses Nodemailer with Gmail App Passwords for authenticated email delivery.
 * Falls back to console logging if SMTP credentials are not configured.
 */

// Create reusable transporter instance
const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  // If SMTP credentials are not configured, return null (will fallback to console log)
  if (!host || !user || !pass || user === 'your-email@gmail.com') {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, // true for 465, false for other ports (STARTTLS)
    auth: {
      user,
      pass,
    },
    tls: {
      rejectUnauthorized: false, // Allow self-signed certificates in dev
    },
  });
};

/**
 * Sends an email using the configured SMTP transporter.
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email address
 * @param {string} options.subject - Email subject line
 * @param {string} options.text - Plain text body
 * @param {string} [options.html] - HTML body (optional, takes priority over text)
 * @returns {Promise<Object>} Nodemailer send result
 */
const sendEmail = async (options) => {
  const transporter = createTransporter();

  // Fallback: If no SMTP config, log to console (development mode)
  if (!transporter) {
    console.log('======================================================');
    console.log('[MAIL_SERVICE] SMTP not configured. Logging email instead:');
    console.log(`[MAIL_SERVICE] To: ${options.to}`);
    console.log(`[MAIL_SERVICE] Subject: ${options.subject}`);
    console.log(`[MAIL_SERVICE] Body: ${options.text}`);
    console.log('======================================================');
    return { messageId: 'mock-dev-mode', accepted: [options.to] };
  }

  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.EMAIL_FROM || 'AI Cyber Vault <no-reply@cybervault.ai>',
    to: options.to,
    subject: options.subject,
    text: options.text,
  };

  // Attach HTML body if provided
  if (options.html) {
    mailOptions.html = options.html;
  }

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`[MAIL_SERVICE] Email sent successfully to ${options.to} (MessageID: ${info.messageId})`);
    return info;
  } catch (err) {
    console.error(`[MAIL_SERVICE] Failed to send email to ${options.to}:`, err.message);
    throw err;
  }
};

module.exports = sendEmail;
