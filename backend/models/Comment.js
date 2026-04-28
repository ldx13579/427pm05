const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  content: {
    type: String,
    required: [true, '评论内容不能为空'],
    trim: true,
    minlength: [1, '评论内容不能为空'],
    maxlength: [2000, '评论最多2000个字符']
  },
  postId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Post',
    required: true
  },
  authorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  parentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    default: null
  },
  replyToId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  likesCount: {
    type: Number,
    default: 0
  },
  repliesCount: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['published', 'hidden', 'deleted'],
    default: 'published'
  },
  isTop: {
    type: Boolean,
    default: false
  },
  moderationStatus: {
    type: String,
    enum: ['auto_approved', 'pending_review', 'rejected', 'approved'],
    default: 'auto_approved'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reviewedAt: {
    type: Date,
    default: null
  },
  reviewReason: {
    type: String,
    default: ''
  },
  isAggressive: {
    type: Boolean,
    default: false
  },
  aggressiveScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  aggressiveTypes: [{
    type: String,
    enum: [
      'insult',
      'threat',
      'hate_speech',
      'harassment',
      'spam',
      'duplicate',
      'other'
    ]
  }],
  detectedBy: {
    type: String,
    enum: ['rule_based', 'ml_model', 'human_review', 'user_report'],
    default: 'rule_based'
  },
  originalContent: {
    type: String,
    default: ''
  },
  isAutoHidden: {
    type: Boolean,
    default: false
  },
  autoHiddenReason: {
    type: String,
    default: ''
  },
  reportsCount: {
    type: Number,
    default: 0
  },
  ip: {
    type: String,
    default: ''
  },
  userAgent: {
    type: String,
    default: ''
  },
  deviceFingerprint: {
    type: String,
    default: ''
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

commentSchema.index({ postId: 1, status: 1, createdAt: 1 });
commentSchema.index({ parentId: 1, status: 1 });
commentSchema.index({ authorId: 1, status: 1 });
commentSchema.index({ postId: 1, isTop: -1, createdAt: 1 });

module.exports = mongoose.model('Comment', commentSchema);
