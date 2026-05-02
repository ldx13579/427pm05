const mongoose = require('mongoose');

const chapterProgressSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  postId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Post',
    required: true
  },
  chapterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chapter',
    required: true
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  scrollPosition: {
    type: Number,
    default: 0
  },
  lastReadAt: {
    type: Date,
    default: Date.now
  },
  readCount: {
    type: Number,
    default: 1
  },
  totalReadingTime: {
    type: Number,
    default: 0
  },
  isCollected: {
    type: Boolean,
    default: false
  },
  collectedAt: {
    type: Date,
    default: null
  },
  notes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ChapterNote'
  }],
  lastNotedAt: {
    type: Date,
    default: null
  },
  lastHeartbeatAt: {
    type: Date,
    default: null
  },
  heartbeatSessionId: {
    type: String,
    default: null
  },
  sessionStartAt: {
    type: Date,
    default: null
  },
  sessionReadingTime: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

chapterProgressSchema.index({ userId: 1, postId: 1, chapterId: 1 }, { unique: true });
chapterProgressSchema.index({ userId: 1, postId: 1, isRead: 1 });
chapterProgressSchema.index({ userId: 1, isCollected: 1, lastReadAt: -1 });
chapterProgressSchema.index({ chapterId: 1, isRead: 1 });
chapterProgressSchema.index({ userId: 1, lastReadAt: -1 });

module.exports = mongoose.model('ChapterProgress', chapterProgressSchema);
