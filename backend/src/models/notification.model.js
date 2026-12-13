import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // who receives it
    type: {
      type: String,
            enum: ['TASK_ASSIGNED', 'TASK_STATUS_CHANGED', 'ADDED_TO_PROJECT', 'REMOVED_FROM_PROJECT', 'NEW_CHAT_MESSAGE', 'TASK_COMMENT'],
      required: true,
    },
    message: { type: String, required: true, maxlength: 300 },
    link: { type: String, default: '' }, // where the click goes, for example /projects/123
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, organizationId: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);