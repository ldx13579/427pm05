const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, '用户名不能为空'],
    unique: true,
    trim: true,
    minlength: [3, '用户名至少3个字符'],
    maxlength: [20, '用户名最多20个字符']
  },
  email: {
    type: String,
    required: [true, '邮箱不能为空'],
    unique: true,
    trim: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, '请输入有效的邮箱地址']
  },
  phone: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
    match: [/^1[3-9]\d{9}$/, '请输入有效的手机号']
  },
  password: {
    type: String,
    required: [true, '密码不能为空'],
    minlength: [6, '密码至少6个字符'],
    select: false
  },
  avatar: {
    type: String,
    default: ''
  },
  bio: {
    type: String,
    maxlength: [200, '个人简介最多200个字符'],
    default: ''
  },
  role: {
    type: String,
    enum: ['user', 'moderator', 'admin'],
    default: 'user'
  },
  location: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['active', 'banned', 'pending', 'restricted'],
    default: 'active'
  },
  lastLoginAt: {
    type: Date,
    default: Date.now
  },
  postsCount: {
    type: Number,
    default: 0
  },
  commentsCount: {
    type: Number,
    default: 0
  },
  followersCount: {
    type: Number,
    default: 0
  },
  followingCount: {
    type: Number,
    default: 0
  },
  technicalReputation: {
    type: Number,
    default: 0,
    min: 0
  },
  harmonyReputation: {
    type: Number,
    default: 0,
    min: 0
  },
  totalReputation: {
    type: Number,
    default: 0,
    min: 0
  },
  reputationLevel: {
    type: Number,
    default: 1,
    min: 1,
    max: 10
  },
  reputationTags: [{
    type: String,
    enum: [
      'tech_expert',
      'helpful_member',
      'fair_moderator',
      'quality_writer',
      'community_builder',
      'active_participant',
      'trusted_user'
    ]
  }],
  points: {
    type: Number,
    default: 0,
    min: 0
  },
  level: {
    type: Number,
    default: 1,
    min: 1
  },
  banType: {
    type: String,
    enum: [
      'none',
      'temporary',
      'permanent',
      'post_restriction',
      'comment_restriction',
      'pm_restriction',
      'full_restriction'
    ],
    default: 'none'
  },
  banReason: {
    type: String,
    default: ''
  },
  banStartedAt: {
    type: Date,
    default: null
  },
  banEndAt: {
    type: Date,
    default: null
  },
  bannedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  isDemoted: {
    type: Boolean,
    default: false
  },
  demotionReason: {
    type: String,
    default: ''
  },
  demotionStartedAt: {
    type: Date,
    default: null
  },
  demotionEndAt: {
    type: Date,
    default: null
  },
  demotedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  restrictions: {
    canPost: { type: Boolean, default: true },
    canComment: { type: Boolean, default: true },
    canPrivateMessage: { type: Boolean, default: true },
    canLike: { type: Boolean, default: true },
    canCollect: { type: Boolean, default: true },
    canEditProfile: { type: Boolean, default: true },
    canReport: { type: Boolean, default: true }
  },
  postFrequencyLimit: {
    type: Number,
    default: 0
  },
  lastPostAt: {
    type: Date,
    default: null
  },
  postsToday: {
    type: Number,
    default: 0
  },
  lastPostDate: {
    type: String,
    default: ''
  },
  commentFrequencyLimit: {
    type: Number,
    default: 0
  },
  lastCommentAt: {
    type: Date,
    default: null
  },
  commentsToday: {
    type: Number,
    default: 0
  },
  lastCommentDate: {
    type: String,
    default: ''
  },
  warningsCount: {
    type: Number,
    default: 0
  },
  lastWarningAt: {
    type: Date,
    default: null
  },
  warnings: [{
    reason: { type: String, required: true },
    description: { type: String, default: '' },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    issuedAt: { type: Date, default: Date.now },
    referenceType: { type: String },
    referenceId: { type: mongoose.Schema.Types.ObjectId },
    isExpired: { type: Boolean, default: false },
    expiresAt: { type: Date }
  }],
  deviceFingerprints: [{
    type: String
  }],
  lastIp: {
    type: String,
    default: ''
  },
  lastUserAgent: {
    type: String,
    default: ''
  },
  lastDeviceFingerprint: {
    type: String,
    default: ''
  },
  relatedAccounts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isSuspicious: {
    type: Boolean,
    default: false
  },
  suspiciousReason: {
    type: String,
    default: ''
  },
  riskScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  unlockedPermissions: [{
    type: String,
    enum: [
      'quality_tag',
      'early_access',
      'custom_avatar',
      'custom_banner',
      'create_polls',
      'pin_comments',
      'extended_post_length',
      'anonymous_posting',
      'markdown_advanced',
      'media_upload_large'
    ]
  }],
  achievements: [{
    type: String,
    enum: [
      'first_post',
      'first_comment',
      'hundred_likes',
      'hundred_posts',
      'year_member',
      'helpful_10',
      'quality_5',
      'moderator_month',
      'no_warnings_year',
      'tech_expert_100'
    ],
    unlockedAt: { type: Date, default: Date.now }
  }],
  moderationStats: {
    totalReportsHandled: { type: Number, default: 0 },
    fairDecisions: { type: Number, default: 0 },
    overturnedDecisions: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    bestStreak: { type: Number, default: 0 }
  },
  hasPendingAppeal: {
    type: Boolean,
    default: false
  },
  lastAppealAt: {
    type: Date,
    default: null
  },
  appealCount: {
    type: Number,
    default: 0
  },
  lastActiveAt: {
    type: Date,
    default: Date.now
  },
  firstLoginAt: {
    type: Date,
    default: Date.now
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verifiedType: {
    type: String,
    enum: ['personal', 'organization', 'celebrity', 'expert', 'none'],
    default: 'none'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.index({ username: 'text', email: 'text', bio: 'text' });

module.exports = mongoose.model('User', userSchema);
