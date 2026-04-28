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
