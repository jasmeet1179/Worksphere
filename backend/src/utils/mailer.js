import nodemailer from 'nodemailer';

// If no mail settings exist (for example on a test machine), the email text is printed
// in the terminal instead. This keeps development working without Gmail.
const configured = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

const transporter = configured
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

export async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    console.log(`\n[mail not configured] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  await transporter.sendMail({
    from: `WorkSphere <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  });
}