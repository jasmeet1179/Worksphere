import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../src/models/user.model.js';
import { PasswordReset } from '../src/models/passwordReset.model.js';

const email = (process.argv[2] || '').trim().toLowerCase();
if (!email) {
  console.log('Use: node scripts/resetTest.js your@email.com');
  process.exit(1);
}

console.log('SMTP_USER set:', Boolean(process.env.SMTP_USER));
console.log('SMTP_PASS set:', Boolean(process.env.SMTP_PASS));
console.log('CLIENT_URL   :', process.env.CLIENT_URL);

await mongoose.connect(process.env.MONGO_URI);

const user = await User.findOne({ email });
console.log('\nAccount found:', Boolean(user), user ? `(active: ${user.isActive})` : '');

const saved = user ? await PasswordReset.countDocuments({ userId: user._id }) : 0;
console.log('Reset links waiting in database:', saved);

if (!user) {
  console.log('\nNo account has this email. This is why no mail arrives. Sign up with it first.');
}

await mongoose.disconnect();