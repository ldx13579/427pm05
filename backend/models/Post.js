const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, '帖子标题不能为空'],
    trim: true,
    minlength: [5, '标题至少5个字符'],
    maxlength: [200, '标题最多200个字符']
  },
  content: {
    type: String,
    required: [true, '帖子内容不能为空'],
    minlength: [10, '内容至少10个字符']
  },
  htmlContent: {
    type: String,
    default: ''
  },
  summary: {
    type: String,
    maxlength: [300, '摘要最多300个字符'],
    default: ''
  },
  coverImage: {
    type: String,
    default: ''
  },
  images: [{
    type: String
  }],
  tags: [{
    type: String,
    trim: true
  }],
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, '请选择版块']
  },
  authorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'hidden', 'deleted'],
    default: 'published'
  },
  isTop: {
    type: Boolean,
    default: false
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  isLocked: {
    type: Boolean,
    default: false
  },
  viewsCount: {
    type: Number,
    default: 0
  },
  commentsCount: {
    type: Number,
    default: 0
  },
  likesCount: {
    type: Number,
    default: 0
  },
  collectsCount: {
    type: Number,
    default: 0
  },
  lastCommentedAt: {
    type: Date,
    default: Date.now
  },
  isCooling: {
    type: Boolean,
    default: false
  },
  coolingReason: {
    type: String,
    enum: [
      'aggressive_comments',
      'multiple_reports',
      'controversial_topic',
      'duplicate_posts',
      'manual_cooling',
      'other'
    ],
    default: null
  },
  coolingTriggerType: {
    type: String,
    enum: [
      'report_count',
      'aggressive_percentage',
      'manual',
      'auto_detection'
    ],
    default: null
  },
  coolingTriggerCount: {
    type: Number,
    default: null
  },
  coolingStartedAt: {
    type: Date,
    default: null
  },
  coolingEndAt: {
    type: Date,
    default: null
  },
  coolingBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reportsCount: {
    type: Number,
    default: 0
  },
  recentReports: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Report'
  }],
  aggressiveCommentsCount: {
    type: Number,
    default: 0
  },
  lastAggressiveCommentAt: {
    type: Date,
    default: null
  },
  isAuthorEditDisabled: {
    type: Boolean,
    default: false
  },
  isSerialized: {
    type: Boolean,
    default: false
  },
  totalChapters: {
    type: Number,
    default: 0
  },
  publishedChapters: {
    type: Number,
    default: 0
  },
  lastChapterUpdatedAt: {
    type: Date,
    default: null
  },
  isChapterPaid: {
    type: Boolean,
    default: false
  },
  totalWordCount: {
    type: Number,
    default: 0
  },
  totalReadingTime: {
    type: Number,
    default: 0
  },
  isQualityPost: {
    type: Boolean,
    default: false
  },
  qualityScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  technicalTags: [{
    type: String
  }],
  isTechnicalPost: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

postSchema.index({ title: 'text', content: 'text', tags: 'text' });
postSchema.index({ categoryId: 1, status: 1, createdAt: -1 });
postSchema.index({ authorId: 1, status: 1 });
postSchema.index({ isTop: -1, createdAt: -1 });
postSchema.index({ viewsCount: -1, createdAt: -1 });
postSchema.index({ commentsCount: -1, createdAt: -1 });
postSchema.index({ likesCount: -1, createdAt: -1 });
postSchema.index({ lastCommentedAt: -1 });

module.exports = mongoose.model('Post', postSchema);
