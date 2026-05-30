import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Ensure .env is loaded from the project root (works in both local & Render)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../..', '.env') });

/**
 * Creates a Nodemailer transporter.
 * Automatically uses `service: 'gmail'` when MAIL_HOST contains 'gmail'
 * — this is the most reliable method on cloud platforms like Render.
 */
const createTransporter = () => {
  const mailUser = process.env.MAIL_USER;
  const mailPass = process.env.MAIL_PASS;
  const mailHost = process.env.MAIL_HOST || 'smtp.gmail.com';
  const mailPort = Number(process.env.MAIL_PORT) || 465;

  console.log('[EMAIL] Creating transporter:', {
    MAIL_HOST: mailHost,
    MAIL_PORT: mailPort,
    MAIL_USER: mailUser ? `${mailUser.substring(0, 6)}***` : 'NOT SET',
    MAIL_PASS: mailPass ? 'SET (hidden)' : 'NOT SET',
    MAIL_FROM: process.env.MAIL_FROM || '(using MAIL_USER)',
  });

  // Gmail-specific config — most reliable on Render & cloud deployments
  if (mailHost.includes('gmail')) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: mailUser,
        pass: mailPass,   // Must be a Gmail App Password (not account password)
      },
      tls: {
        rejectUnauthorized: false, // Needed on Render / some cloud hosts
      },
    });
  }

  // Generic SMTP fallback (for non-Gmail providers)
  return nodemailer.createTransport({
    host: mailHost,
    port: mailPort,
    secure: mailPort === 465,    // true = TLS (port 465), false = STARTTLS (587)
    auth: {
      user: mailUser,
      pass: mailPass,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 15000,
    tls: {
      rejectUnauthorized: false,
    },
  });
};

/**
 * Sends an onboarding email to a newly created parent with login credentials.
 *
 * @param {object} parent      - Parent object with { parentName, email, mobileNumber }
 * @param {object} student     - Student data with { studentName, class, section }
 * @param {string} schoolName  - Name of the school for display
 * @param {string} rawPassword - Plaintext temporary password to include in the email
 * @returns {boolean}          - true if email sent, false on failure (never throws)
 */
export const sendOnboardingEmail = async (parent, student, schoolName, rawPassword) => {
  console.log('\n[EMAIL] ========== sendOnboardingEmail called ==========');
  console.log('[EMAIL] Recipient    :', parent?.email);
  console.log('[EMAIL] Parent Name  :', parent?.parentName);
  console.log('[EMAIL] Student      :', student?.studentName);
  console.log('[EMAIL] School       :', schoolName);
  console.log('[EMAIL] Password Set :', rawPassword ? `YES (${rawPassword.length} chars)` : 'NO ⚠️');

  // --- Guard: Required env vars ---
  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
    console.error('[EMAIL] ❌ MAIL_USER or MAIL_PASS not set in .env — skipping email send.');
    return false;
  }

  // --- Guard: Recipient email ---
  if (!parent?.email) {
    console.error('[EMAIL] ❌ Parent email is missing — cannot send email.');
    return false;
  }

  // --- Guard: Password ---
  if (!rawPassword) {
    console.warn('[EMAIL] ⚠️ rawPassword is empty — email will be sent but credentials box will be blank.');
  }

  try {
    const transporter = createTransporter();

    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const fromAddress = process.env.MAIL_FROM || process.env.MAIL_USER;
    const studentClass = student?.class || '';
    const studentSection = student?.section || '';
    const studentName = student?.studentName || 'your child';

    const mailOptions = {
      from: `"${schoolName} — School Bus Tracking" <${fromAddress}>`,
      to: parent.email,
      subject: `🎒 Welcome to ${schoolName} — Your School Bus Tracking Account`,
      html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to ${schoolName}</title>
</head>
<body style="margin:0; padding:0; background:#f4f6f9; font-family: Arial, Helvetica, sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9; padding:30px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:16px; overflow:hidden; box-shadow:0 4px 24px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1a3c2e 0%,#2d6a4f 100%); padding:36px 40px; text-align:center;">
              <p style="margin:0; color:rgba(255,255,255,0.6); font-size:12px; letter-spacing:3px; text-transform:uppercase; font-weight:700;">
                School Bus Tracking System
              </p>
              <h1 style="margin:10px 0 0 0; color:#ffffff; font-size:26px; font-weight:800; letter-spacing:0.5px;">
                ${schoolName}
              </h1>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:36px 40px 0 40px;">
              <p style="margin:0; font-size:16px; color:#333; line-height:1.6;">
                Hello <strong>${parent.parentName}</strong>,
              </p>
              <p style="margin:12px 0 0 0; font-size:15px; color:#555; line-height:1.7;">
                Your child <strong>${studentName}</strong>
                ${studentClass ? `(Class ${studentClass}${studentSection ? ' — ' + studentSection : ''})` : ''}
                has been successfully registered in the <strong>${schoolName}</strong> School Bus
                Tracking system. Below are your login credentials to access the Parent Dashboard.
              </p>
            </td>
          </tr>

          <!-- Credentials Box -->
          <tr>
            <td style="padding:28px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f7f4; border:1.5px solid #c3ddd1; border-radius:12px; padding:24px;">
                <tr>
                  <td style="padding:0 0 14px 0;">
                    <p style="margin:0; font-size:11px; font-weight:800; letter-spacing:2px; text-transform:uppercase; color:#2d6a4f;">
                      🔐 YOUR LOGIN CREDENTIALS
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 0;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td width="130" style="font-size:13px; color:#666; font-weight:600; padding:6px 0;">Mobile Number:</td>
                        <td style="font-size:14px; color:#1a1a1a; font-weight:700; padding:6px 0;">${parent.mobileNumber}</td>
                      </tr>
                      <tr>
                        <td width="130" style="font-size:13px; color:#666; font-weight:600; padding:6px 0;">Password:</td>
                        <td style="padding:6px 0;">
                          <span style="background:#1a3c2e; color:#ffffff; font-family:monospace; font-size:18px; font-weight:700; letter-spacing:4px; padding:6px 14px; border-radius:6px; display:inline-block;">
                            ${rawPassword}
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-top:14px;">
                    <p style="margin:0; font-size:12px; color:#888; line-height:1.5;">
                      ⚠️ Please change your password after your first login for security.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CTA Button -->
          <tr>
            <td style="padding:0 40px 36px 40px; text-align:center;">
              <a href="${baseUrl}"
                 style="display:inline-block; background:#2d6a4f; color:#ffffff; text-decoration:none;
                        padding:14px 36px; border-radius:10px; font-size:15px; font-weight:700;
                        letter-spacing:0.5px; margin-bottom:12px;">
                Open Parent Dashboard →
              </a>
              <p style="margin:12px 0 0 0; font-size:13px; color:#888;">
                Use your mobile number and the password above to log in.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8f9fa; border-top:1px solid #eee; padding:20px 40px; text-align:center;">
              <p style="margin:0; font-size:12px; color:#aaa; line-height:1.6;">
                This is an automated message from <strong>${schoolName}</strong>.<br/>
                If you did not expect this email, please contact the school administration.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
    };

    console.log('[EMAIL] Mail options ready:');
    console.log('[EMAIL]   From    :', mailOptions.from);
    console.log('[EMAIL]   To      :', mailOptions.to);
    console.log('[EMAIL]   Subject :', mailOptions.subject);
    console.log('[EMAIL] Calling transporter.sendMail() now...');

    const info = await transporter.sendMail(mailOptions);

    console.log('[EMAIL] ✅ Email sent successfully!');
    console.log('[EMAIL]   Message ID :', info.messageId);
    console.log('[EMAIL]   Response   :', info.response);
    console.log('[EMAIL] ================================================\n');

    return true;

  } catch (error) {
    console.error('[EMAIL] ❌ Email sending FAILED:');
    console.error('[EMAIL]   message  :', error.message);
    console.error('[EMAIL]   code     :', error.code);
    console.error('[EMAIL]   command  :', error.command);
    console.error('[EMAIL]   response :', error.response);
    console.error('[EMAIL] ================================================\n');
    // Never throw — email failure must not crash parent/student creation
    return false;
  }
};

export default { sendOnboardingEmail };