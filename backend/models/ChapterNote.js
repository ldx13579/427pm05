const mongoose = require('mongoose');

const chapterNoteSchema = new mongoose.Schema({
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
  content: {
    type: String,
    required: [true, '笔记内容不能为空'],
    trim: true,
    minlength: [1, '笔记内容至少1个字符'],
    maxlength: [5000, '笔记内容最多5000个字符']
  },
  highlightText: {
    type: String,
    default: '',
    maxlength: [1000, '高亮文本最多1000个字符']
  },
  highlightPosition: {
    startOffset: { type: Number, default: 0 },
    endOffset: { type: Number, default: 0 }
  },
  color: {
    type: String,
    enum: ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'],
    default: 'yellow'
  },
  isPrivate: {
    type: Boolean,
    default: true
  },
  likesCount: {
    type: Number,
    default: 0
  },
  commentsCount: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['active', 'deleted'],
    default: 'active'
  },
  editedAt: {
    type: Date,
    default: null
  },
  editCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

chapterNoteSchema.index({ userId: 1, chapterId: 1, status: 1 });
chapterNoteSchema.index({ chapterId: 1, isPrivate: 1, status: 1 });
chapterNoteSchema.index({ postId: 1, userId: 1, createdAt: -1 });
chapterNoteSchema.index({ createdAt: -1, status: 1 });

module.exports = mongoose.model('ChapterNote', chapterNoteSchema);
