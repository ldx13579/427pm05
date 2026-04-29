const mongoose = require('mongoose');

const chapterSchema = new mongoose.Schema({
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
  title: {
    type: String,
    required: [true, '章节标题不能为空'],
    trim: true,
    minlength: [1, '标题至少1个字符'],
    maxlength: [200, '标题最多200个字符']
  },
  chapterNumber: {
    type: Number,
    required: true,
    min: 1
  },
  content: {
    type: String,
    required: [true, '章节内容不能为空'],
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
  status: {
    type: String,
    enum: ['draft', 'published', 'hidden', 'deleted'],
    default: 'draft'
  },
  isPaid: {
    type: Boolean,
    default: false
  },
  price: {
    type: Number,
    default: 0,
    min: 0
  },
  viewsCount: {
    type: Number,
    default: 0
  },
  uniqueViewsCount: {
    type: Number,
    default: 0
  },
  collectsCount: {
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
  wordCount: {
    type: Number,
    default: 0
  },
  readingTime: {
    type: Number,
    default: 0
  },
  publishedAt: {
    type: Date,
    default: null
  },
  lastReadAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

chapterSchema.index({ postId: 1, chapterNumber: 1 }, { unique: true });
chapterSchema.index({ postId: 1, status: 1, chapterNumber: 1 });
chapterSchema.index({ authorId: 1, status: 1 });
chapterSchema.index({ publishedAt: -1, status: 1 });
chapterSchema.index({ viewsCount: -1, status: 1 });

module.exports = mongoose.model('Chapter', chapterSchema);
