import 'dotenv/config';
import mongoose from 'mongoose';
import { Project } from '../src/models/project.model.js';
import { OrgMember } from '../src/models/orgMember.model.js';
import { ProjectMember } from '../src/models/projectMember.model.js';

await mongoose.connect(process.env.MONGO_URI);

const admins = await OrgMember.find({ role: 'ADMIN', isActive: true });
const projects = await Project.find({}).select('_id organizationId');
let added = 0;

for (const p of projects) {
  for (const a of admins.filter((x) => String(x.organizationId) === String(p.organizationId))) {
    const res = await ProjectMember.updateOne(
      { projectId: p._id, userId: a.userId },
      { $setOnInsert: { organizationId: p.organizationId } },
      { upsert: true }
    );
    if (res.upsertedCount) added++;
  }
}

console.log(`Done. Added ${added} admin membership(s).`);
await mongoose.disconnect();