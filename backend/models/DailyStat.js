const mongoose = require('mongoose');

const dailyStatSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    unique: true
  },
  newUsers: {
    type: Number,
    default: 0
  },
  activeUsers: {
    type: Number,
    default: 0
  },
  newPosts: {
    type: Number,
    default: 0
  },
  newComments: {
    type: Number,
    default: 0
  },
  totalViews: {
    type: Number,
    default: 0
  },
  totalLikes: {
    type: Number,
    default: 0
  },
  userLocations: {
    type: Map,
    of: Number,
    default: {}
  },
  hotTopics: [{
    topic: String,
    count: Number
  }]
}, {
  timestamps: true
});

dailyStatSchema.index({ date: 1 }, { unique: true });
dailyStatSchema.index({ date: -1 });

module.exports = mongoose.model('DailyStat', dailyStatSchema);
