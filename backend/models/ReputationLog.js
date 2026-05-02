const mongoose = require('mongoose');

const reputationLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['technical', 'harmony'],
    required: true
  },
  change: {
    type: Number,
    required: true
  },
  previousValue: {
    type: Number,
    default: 0
  },
  newValue: {
    type: Number,
    default: 0
  },
  reason: {
    type: String,
    required: true,
    enum: [
      'post_featured',
      'post_high_likes',
      'post_quality',
      'post_reported',
      'comment_quality',
      'comment_reported',
      'moderation_fair',
      'moderation_unfair',
      'report_valid',
      'report_invalid',
      'dispute_resolved_fair',
      'spam_behavior',
      'harassment',
      'appeal_approved',
      'manual_adjustment',
      'achievement_unlocked'
    ]
  },
  description: {
    type: String,
    maxlength: [500, '描述最多500个字符'],
    default: ''
  },
  referenceType: {
    type: String,
    enum: ['post', 'comment', 'report', 'dispute', 'appeal', 'achievement', 'other'],
    default: null
  },
  referenceId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  grantedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  isAutomated: {
    type: Boolean,
    default: true
  },
  isReversible: {
    type: Boolean,
    default: true
  },
  reversedAt: {
    type: Date,
    default: null
  },
  reversedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

reputationLogSchema.index({ userId: 1, type: 1, createdAt: -1 });
reputationLogSchema.index({ referenceType: 1, referenceId: 1 });
reputationLogSchema.index({ grantedBy: 1, createdAt: -1 });
reputationLogSchema.index({ userId: 1, reason: 1 });

module.exports = mongoose.model('ReputationLog', reputationLogSchema);
