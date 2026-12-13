import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { Organization } from '../models/organization.model.js';
import { OrgMember } from '../models/orgMember.model.js';

if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to seed in production.');
    process.exit(1);
}

const opts = { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true };


const upsertOrg = (name) =>
    Organization.findOneAndUpdate({ name }, { $set: { name } }, opts);

const upsertUser = (name, email, passwordHash) =>
    User.findOneAndUpdate({ email }, { $set: { name, passwordHash, isActive: true } }, opts);

const upsertMember = (org, user, role) =>
    OrgMember.findOneAndUpdate(
        { organizationId: org._id, userId: user._id },
        { $set: { role, isActive: true } },
        opts
    );

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Seeding...');

    const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD || 'ChangeMe123!', 12);

    const acme = await upsertOrg('Acme Corp');
    const globex = await upsertOrg('Globex Inc');

    const admin = await upsertUser('Alice Admin', 'admin@acme.test', passwordHash);
    const manager = await upsertUser('Mark Manager', 'manager@acme.test', passwordHash);
    const member = await upsertUser('Maya Member', 'member@acme.test', passwordHash);
    const user = await upsertUser('Uma User', 'user@acme.test', passwordHash);
    const globexAdmin = await upsertUser('Gary Globex', 'admin@globex.test', passwordHash);

    await upsertMember(acme, admin, 'ADMIN');
    await upsertMember(acme, manager, 'MANAGER');
    await upsertMember(acme, member, 'MEMBER');
    await upsertMember(acme, user, 'MEMBER');
    await upsertMember(globex, globexAdmin, 'ADMIN');

    await Organization.updateOne({ _id: acme._id }, { createdBy: admin._id });
    await Organization.updateOne({ _id: globex._id }, { createdBy: globexAdmin._id });

    console.table([
        { email: 'admin@acme.test', org: 'Acme Corp', role: 'ADMIN' },
        { email: 'manager@acme.test', org: 'Acme Corp', role: 'MANAGER' },
        { email: 'member@acme.test', org: 'Acme Corp', role: 'MEMBER' },
        { email: 'user@acme.test', org: 'Acme Corp', role: 'MEMBER' },
        { email: 'admin@globex.test', org: 'Globex Inc', role: 'ADMIN' },
    ]);
    console.log('Done. Password for all accounts:', process.env.SEED_PASSWORD || 'ChangeMe123!');
    await mongoose.disconnect();
}

run().catch(async (err) => {
    console.error('Seeding failed:', err.message);
    await mongoose.disconnect();
    process.exit(1);
});