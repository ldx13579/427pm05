const mongoose = require('mongoose');

const tokenBlacklistSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  jti: {
    type: String,
    default: null,
    index: true
  },
  exp: {
    type: Date,
    required: true
  },
  iat: {
    type: Date,
    required: true
  },
  reason: {
    type: String,
    enum: [
      'user_logout',
      'user_ban',
      'password_change',
      'security_threat',
      'token_compromise',
      'admin_revocation',
      'auto_ban',
      'warning_escalation'
    ],
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  revokedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  revokedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

tokenBlacklistSchema.index({ userId: 1, revokedAt: -1 });
tokenBlacklistSchema.index({ exp: 1 }, { expireAfterSeconds: 0 });

tokenBlacklistSchema.statics.blacklistToken = async function(token, decoded, reason, options = {}) {
  if (!token || !decoded) {
    throw new Error('Token and decoded payload are required');
  }

  const existing = await this.findOne({ token });
  if (existing) {
    return existing;
  }

  const blacklistedToken = await this.create({
    token,
    userId: decoded.id || decoded.userId,
    jti: decoded.jti || null,
    exp: new Date(decoded.exp * 1000),
    iat: new Date(decoded.iat * 1000),
    reason,
    description: options.description || '',
    revokedBy: options.revokedBy || null
  });

  return blacklistedToken;
};

tokenBlacklistSchema.statics.isBlacklisted = async function(token, decoded) {
  if (!token) return false;

  const blacklisted = await this.findOne({ token });
  if (blacklisted) return true;

  if (decoded && decoded.jti) {
    const jtiBlacklisted = await this.findOne({ jti: decoded.jti });
    if (jtiBlacklisted) return true;
  }

  return false;
};

tokenBlacklistSchema.statics.revokeAllUserTokens = async function(userId, reason, options = {}) {
  if (!userId) {
    throw new Error('userId is required');
  }

  const revokedTokens = await this.create({
    userId,
    token: 'ALL_TOKENS_' + userId.toString() + '_' + Date.now(),
    jti: null,
    exp: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    iat: new Date(),
    reason,
    description: options.description || 'Revoked all active tokens for user',
    revokedBy: options.revokedBy || null
  });

  return revokedTokens;
};

tokenBlacklistSchema.statics.isAllTokensRevoked = async function(userId) {
  if (!userId) return false;

  const tokenPrefix = 'ALL_TOKENS_' + userId.toString() + '_';

  const recentRevocation = await this.findOne({
    userId,
    token: new RegExp('^' + tokenPrefix),
    exp: { $gt: new Date() }
  }).sort({ revokedAt: -1 });

  return !!recentRevocation;
};

tokenBlacklistSchema.statics.getLatestRevocation = async function(userId) {
  if (!userId) return null;

  const tokenPrefix = 'ALL_TOKENS_' + userId.toString() + '_';

  return await this.findOne({
    userId,
    token: new RegExp('^' + tokenPrefix)
  }).sort({ revokedAt: -1 });
};

tokenBlacklistSchema.statics.cleanupExpired = async function() {
  const now = new Date();
  const result = await this.deleteMany({ exp: { $lt: now } });
  return result.deletedCount;
};

module.exports = mongoose.model('TokenBlacklist', tokenBlacklistSchema);
