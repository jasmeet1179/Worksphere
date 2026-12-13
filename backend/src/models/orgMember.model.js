import mongoose from 'mongoose';

const orgMemberSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['ADMIN', 'MANAGER', 'MEMBER'], required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

orgMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export const OrgMember = mongoose.model('OrgMember', orgMemberSchema);