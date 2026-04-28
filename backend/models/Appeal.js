const mongoose = require('mongoose');

const appealSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  banType: {
    type: String,
    required: true,
    enum: [
      'permanent_ban',
      'temporary_ban',
      'post_restriction',
      'comment_restriction',
      'pm_restriction',
      'reputation_penalty',
      'other'
    ]
  },
  originalBanReason: {
    type: String,
    required: true,
    maxlength: [1000, '原封禁原因最多1000个字符']
  },
  originalBanDate: {
    type: Date,
    required: true
  },
  originalBannedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  appealReason: {
    type: String,
    required: [true, '申诉理由不能为空'],
    minlength: [20, '申诉理由至少20个字符'],
    maxlength: [2000, '申诉理由最多2000个字符']
  },
  evidence: [{
    type: String
  }],
  status: {
    type: String,
    enum: ['pending', 'reviewing', 'approved', 'rejected', 'partially_approved'],
    default: 'pending'
  },
  handledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  handledAt: {
    type: Date,
    default: null
  },
  decision: {
    type: String,
    default: ''
  },
  decisionReason: {
    type: String,
    maxlength: [1000, '决策理由最多1000个字符'],
    default: ''
  },
  punishmentAdjustment: {
    type: String,
    enum: ['full_repeal', 'partial_repeal', 'reduction', 'extension', 'no_change'],
    default: 'no_change'
  },
  newExpiryDate: {
    type: Date,
    default: null
  },
  isAppealable: {
    type: Boolean,
    default: true
  },
  appealLevel: {
    type: Number,
    default: 1,
    min: 1,
    max: 3
  },
  relatedFingerprint: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeviceFingerprint',
    default: null
  },
  relatedAccounts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  notes: [{
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    content: {
      type: String,
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    isPrivate: {
      type: Boolean,
      default: true
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

appealSchema.index({ userId: 1, status: 1, createdAt: -1 });
appealSchema.index({ status: 1, createdAt: 1 });
appealSchema.index({ handledBy: 1, status: 1 });
appealSchema.index({ banType: 1, status: 1 });
appealSchema.index({ relatedFingerprint: 1 });

module.exports = mongoose.model('Appeal', appealSchema);
