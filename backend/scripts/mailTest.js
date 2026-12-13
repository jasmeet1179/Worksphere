import 'dotenv/config';
import { sendMail } from '../src/utils/mailer.js';

await sendMail({
  to: process.env.SMTP_USER,
  subject: 'WorkSphere mail test',
  text: 'If you can read this, mail works.',
});
console.log('Done');