const mongoose = require('mongoose');

const deviceFingerprintSchema = new mongoose.Schema({
  fingerprint: {
    type: String,
    required: true,
    unique: true
  },
  userIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  ip: {
    type: String,
    default: ''
  },
  userAgent: {
    type: String,
    default: ''
  },
  deviceInfo: {
    browser: { type: String, default: '' },
    browserVersion: { type: String, default: '' },
    os: { type: String, default: '' },
    osVersion: { type: String, default: '' },
    deviceType: { type: String, enum: ['desktop', 'mobile', 'tablet', 'unknown'], default: 'unknown' },
    screenResolution: { type: String, default: '' },
    language: { type: String, default: '' },
    timezone: { type: String, default: '' }
  },
  ipInfo: {
    country: { type: String, default: '' },
    region: { type: String, default: '' },
    city: { type: String, default: '' },
    isp: { type: String, default: '' },
    isProxy: { type: Boolean, default: false },
    isVpn: { type: Boolean, default: false }
  },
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
  firstSeenAt: {
    type: Date,
    default: Date.now
  },
  lastSeenAt: {
    type: Date,
    default: Date.now
  },
  useCount: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

deviceFingerprintSchema.index({ ip: 1 });
deviceFingerprintSchema.index({ userIds: 1 });
deviceFingerprintSchema.index({ isSuspicious: 1, riskScore: -1 });
deviceFingerprintSchema.index({ lastSeenAt: -1 });
deviceFingerprintSchema.index({ 'deviceInfo.deviceType': 1, 'ipInfo.country': 1 });

module.exports = mongoose.model('DeviceFingerprint', deviceFingerprintSchema);
