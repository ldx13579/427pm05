const mongoose = require('mongoose');
const { WARNING_THRESHOLDS, BAN_ACTIONS } = require('./permissions');
const { User } = require('../models');
const { revokeAllUserTokens } = require('../middleware/auth');

const WARNING_REASONS = {
  spam_content: '垃圾内容',
  aggressive_language: '攻击性语言',
  harassment: '骚扰他人',
  hate_speech: '仇恨言论',
  violation_terms: '违反服务条款',
  multiple_reports: '多次被举报',
  duplicate_content: '重复内容',
  inappropriate_tag: '不当标签',
  other: '其他违规'
};

const addWarning = async (userId, reason, options = {}) => {
  const session = await mongoose.startSession();
  
  try {
    let result = null;
    
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      
      if (!user) {
        throw new Error('用户不存在');
      }

      const now = new Date();
      const expiryDate = new Date(
        now.getTime() + WARNING_THRESHOLDS.WARNING_EXPIRY_DAYS * 24 * 60 * 60 * 1000
      );

      const activeWarnings = (user.warnings || []).filter(w => 
        !w.isExpired && w.expiresAt > now
      );

      const newWarning = {
        reason: reason || 'other',
        description: options.description || WARNING_REASONS[reason] || '违规行为',
        issuedBy: options.issuedBy || null,
        issuedAt: now,
        referenceType: options.referenceType || null,
        referenceId: options.referenceId || null,
        isExpired: false,
        expiresAt: expiryDate
      };

      const newWarningsCount = activeWarnings.length + 1;

      const threshold = WARNING_THRESHOLDS.getThresholdByCount(newWarningsCount);
      
      let escalationAction = null;
      let updates = {
        warnings: [...(user.warnings || []), newWarning],
        warningsCount: newWarningsCount,
        lastWarningAt: now
      };

      if (threshold && threshold.action !== 'warning_only') {
        escalationAction = threshold;
        
        if (threshold.action === 'comment_restriction') {
          const restrictionData = BAN_ACTIONS.applyCommentRestriction(user, {
            reason: threshold.message,
            durationDays: threshold.durationDays,
            demotedBy: options.issuedBy,
            postFrequencyLimit: threshold.restrictions?.postFrequencyLimit
          });
          updates = { ...updates, ...restrictionData };
        } else if (threshold.action === 'temporary_ban' || threshold.action === 'extended_ban') {
          const banData = BAN_ACTIONS.applyTemporaryBan(user, {
            reason: threshold.message,
            durationDays: threshold.durationDays,
            bannedBy: options.issuedBy
          });
          updates = { ...updates, ...banData };
        } else if (threshold.action === 'permanent_ban') {
          const banData = BAN_ACTIONS.applyPermanentBan(user, {
            reason: threshold.message,
            bannedBy: options.issuedBy
          });
          updates = { ...updates, ...banData };
        }
      }

      await User.findByIdAndUpdate(userId, updates, { session });

      if (escalationAction && 
          (escalationAction.action === 'temporary_ban' || 
           escalationAction.action === 'extended_ban' || 
           escalationAction.action === 'permanent_ban')) {
        
        await revokeAllUserTokens(userId, 'auto_ban', {
          description: `自动封禁：累积${newWarningsCount}次警告`,
          revokedBy: options.issuedBy
        });
      }

      result = {
        warningsCount: newWarningsCount,
        threshold: threshold,
        escalated: !!escalationAction,
        escalationAction: escalationAction?.action || null,
        newWarning
      };
    });

    return result;
  } catch (error) {
    console.error('添加警告错误:', error);
    throw error;
  } finally {
    await session.endSession();
  }
};

const expireOldWarnings = async (userId) => {
  const user = await User.findById(userId);
  
  if (!user) {
    return { expired: 0, remaining: 0 };
  }

  const now = new Date();
  const warnings = user.warnings || [];
  
  let expiredCount = 0;
  const updatedWarnings = warnings.map(warning => {
    if (!warning.isExpired && warning.expiresAt <= now) {
      expiredCount++;
      return { ...warning, isExpired: true };
    }
    return warning;
  });

  const activeCount = updatedWarnings.filter(w => !w.isExpired).length;

  if (expiredCount > 0) {
    await User.findByIdAndUpdate(userId, {
      warnings: updatedWarnings,
      warningsCount: activeCount
    });
  }

  return {
    expired: expiredCount,
    remaining: activeCount
  };
};

const checkAndAutoLiftBan = async (userId) => {
  const user = await User.findById(userId);
  
  if (!user) {
    return false;
  }

  if (BAN_ACTIONS.isBanExpired(user)) {
    const updateData = BAN_ACTIONS.liftBan(user);
    await User.findByIdAndUpdate(userId, updateData);
    return true;
  }

  return false;
};

const getActiveWarnings = async (userId) => {
  const user = await User.findById(userId).select('warnings warningsCount lastWarningAt');
  
  if (!user) {
    return { warnings: [], count: 0 };
  }

  const now = new Date();
  const activeWarnings = (user.warnings || []).filter(w => 
    !w.isExpired && w.expiresAt > now
  );

  return {
    warnings: activeWarnings,
    count: activeWarnings.length,
    totalCount: user.warningsCount,
    lastWarningAt: user.lastWarningAt,
    nextThreshold: WARNING_THRESHOLDS.getThresholdByCount(activeWarnings.length + 1)
  };
};

const removeWarning = async (userId, warningIndex, options = {}) => {
  const session = await mongoose.startSession();
  
  try {
    let result = null;
    
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      
      if (!user) {
        throw new Error('用户不存在');
      }

      const warnings = user.warnings || [];
      
      if (warningIndex < 0 || warningIndex >= warnings.length) {
        throw new Error('警告索引无效');
      }

      const removedWarning = warnings[warningIndex];
      const newWarnings = warnings.filter((_, i) => i !== warningIndex);
      
      const now = new Date();
      const activeCount = newWarnings.filter(w => !w.isExpired && w.expiresAt > now).length;

      let updates = {
        warnings: newWarnings,
        warningsCount: activeCount
      };

      if (activeCount === 0 && user.status !== 'active') {
        if (user.banType !== 'permanent') {
          const liftData = BAN_ACTIONS.liftBan(user);
          updates = { ...updates, ...liftData };
        }
      } else if (activeCount < WARNING_THRESHOLDS.MAX_WARNINGS_BEFORE_RESTRICTION && 
                 user.isDemoted) {
        updates.isDemoted = false;
        updates.demotionReason = '';
        updates.demotionStartedAt = null;
        updates.demotionEndAt = null;
        updates.restrictions = {
          ...user.restrictions,
          canComment: true
        };
        updates.postFrequencyLimit = 0;
        updates.commentFrequencyLimit = 0;
      }

      await User.findByIdAndUpdate(userId, updates, { session });

      result = {
        removed: true,
        removedWarning,
        remainingCount: activeCount,
        restrictionsLifted: activeCount === 0 && updates.status === 'active'
      };
    });

    return result;
  } catch (error) {
    console.error('移除警告错误:', error);
    throw error;
  } finally {
    await session.endSession();
  }
};

const banUser = async (userId, banType, options = {}) => {
  const session = await mongoose.startSession();
  
  try {
    let result = null;
    
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      
      if (!user) {
        throw new Error('用户不存在');
      }

      if (user.role === 'admin' && !options.force) {
        throw new Error('无法封禁管理员账户');
      }

      let banData = {};
      
      if (banType === 'permanent') {
        banData = BAN_ACTIONS.applyPermanentBan(user, {
          reason: options.reason || '违反社区规则',
          bannedBy: options.bannedBy
        });
      } else if (banType === 'temporary') {
        banData = BAN_ACTIONS.applyTemporaryBan(user, {
          reason: options.reason || '违反社区规则',
          durationDays: options.durationDays || 7,
          bannedBy: options.bannedBy
        });
      } else if (banType === 'comment_restriction') {
        banData = BAN_ACTIONS.applyCommentRestriction(user, {
          reason: options.reason || '评论功能受限',
          durationDays: options.durationDays || 7,
          demotedBy: options.demotedBy,
          postFrequencyLimit: options.postFrequencyLimit
        });
      }

      await User.findByIdAndUpdate(userId, banData, { session });

      if (banType === 'permanent' || banType === 'temporary') {
        await revokeAllUserTokens(userId, banType === 'permanent' ? 'user_ban' : 'auto_ban', {
          description: options.reason || '账户被封禁',
          revokedBy: options.bannedBy
        });
      }

      result = {
        success: true,
        banType,
        banData: {
          status: banData.status,
          banType: banData.banType,
          banReason: banData.banReason,
          banStartedAt: banData.banStartedAt,
          banEndAt: banData.banEndAt
        }
      };
    });

    return result;
  } catch (error) {
    console.error('封禁用户错误:', error);
    throw error;
  } finally {
    await session.endSession();
  }
};

const unbanUser = async (userId, options = {}) => {
  const session = await mongoose.startSession();
  
  try {
    let result = null;
    
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      
      if (!user) {
        throw new Error('用户不存在');
      }

      const liftData = BAN_ACTIONS.liftBan(user);
      
      await User.findByIdAndUpdate(userId, liftData, { session });

      result = {
        success: true,
        message: '账户已解封',
        newStatus: 'active'
      };
    });

    return result;
  } catch (error) {
    console.error('解封用户错误:', error);
    throw error;
  } finally {
    await session.endSession();
  }
};

const getBanStatus = async (userId) => {
  const user = await User.findById(userId).select(
    'status banType banReason banStartedAt banEndAt bannedBy isDemoted demotionReason demotionStartedAt demotionEndAt restrictions warningsCount'
  );
  
  if (!user) {
    return null;
  }

  const isExpired = BAN_ACTIONS.isBanExpired(user);

  return {
    userId,
    status: user.status,
    banType: user.banType,
    banReason: user.banReason,
    banStartedAt: user.banStartedAt,
    banEndAt: user.banEndAt,
    bannedBy: user.bannedBy,
    isDemoted: user.isDemoted,
    demotionReason: user.demotionReason,
    demotionStartedAt: user.demotionStartedAt,
    demotionEndAt: user.demotionEndAt,
    restrictions: user.restrictions,
    warningsCount: user.warningsCount,
    isExpired,
    isActive: user.status === 'active'
  };
};

module.exports = {
  addWarning,
  expireOldWarnings,
  checkAndAutoLiftBan,
  getActiveWarnings,
  removeWarning,
  banUser,
  unbanUser,
  getBanStatus,
  WARNING_REASONS,
  WARNING_THRESHOLDS
};
