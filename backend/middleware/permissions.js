const { PERMISSION_CHECKS, DAILY_COUNTER_RESET, BAN_ACTIONS } = require('../utils/permissions');
const { User } = require('../models');

const checkRestriction = (actionType) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: '未登录，请先登录' });
      }

      let user = req.user;
      if (typeof user.toObject === 'function') {
        user = user.toObject();
      }

      const fullUser = await User.findById(req.user._id).select(
        '_id status restrictions isDemoted banType banEndAt lastPostDate lastPostAt postsToday lastCommentDate lastCommentAt commentsToday postFrequencyLimit commentFrequencyLimit'
      );

      if (!fullUser) {
        return res.status(401).json({ message: '用户不存在' });
      }

      if (BAN_ACTIONS.isBanExpired(fullUser)) {
        await User.findByIdAndUpdate(fullUser._id, BAN_ACTIONS.liftBan(fullUser));
        fullUser.status = 'active';
        fullUser.banType = 'none';
      }

      if (fullUser.status === 'banned') {
        return res.status(403).json({
          message: '账户已被永久封禁',
          banType: 'permanent',
          banReason: fullUser.banReason
        });
      }

      if (fullUser.status === 'restricted') {
        return res.status(403).json({
          message: '账户处于临时限制状态',
          banType: fullUser.banType,
          banEndAt: fullUser.banEndAt,
          banReason: fullUser.banReason
        });
      }

      const permissionCheck = PERMISSION_CHECKS.checkPermission(fullUser, actionType);
      if (!permissionCheck.allowed) {
        return res.status(403).json({
          message: `权限不足：${actionType} 功能已被限制`,
          restrictedAction: actionType,
          permission: permissionCheck.permission
        });
      }

      if (actionType === 'create_post' || actionType === 'update_post' || actionType === 'create_comment') {
        const counterType = actionType.includes('post') ? 'post' : 'comment';
        
        const { updates, needsSave } = DAILY_COUNTER_RESET.checkAndReset(fullUser, counterType);
        if (needsSave) {
          await User.findByIdAndUpdate(fullUser._id, updates);
        }

        const updatedUser = await User.findById(fullUser._id).select(
          'lastPostDate lastPostAt postsToday lastCommentDate lastCommentAt commentsToday postFrequencyLimit commentFrequencyLimit restrictions isDemoted status'
        );

        const frequencyCheck = DAILY_COUNTER_RESET.canPerformAction(updatedUser, counterType);
        
        if (!frequencyCheck.canPerform) {
          return res.status(429).json({
            message: `操作过于频繁，今日${counterType === 'post' ? '发帖' : '评论'}次数已达上限`,
            current: frequencyCheck.current,
            limit: frequencyCheck.limit,
            remaining: frequencyCheck.remaining,
            action: actionType
          });
        }

        req.userFrequency = frequencyCheck;
      }

      next();
    } catch (error) {
      console.error('权限检查错误:', error);
      res.status(500).json({ message: '权限检查失败' });
    }
  };
};

const canPost = checkRestriction('create_post');
const canComment = checkRestriction('create_comment');
const canPrivateMessage = checkRestriction('send_pm');
const canLike = checkRestriction('like');
const canCollect = checkRestriction('collect');
const canEditProfile = checkRestriction('edit_profile');
const canReport = checkRestriction('report');

const checkBanStatus = async (req, res, next) => {
  try {
    if (!req.user) {
      return next();
    }

    const user = await User.findById(req.user._id).select(
      '_id status banType banEndAt banReason isDemoted'
    );

    if (!user) {
      return res.status(401).json({ message: '用户不存在' });
    }

    if (BAN_ACTIONS.isBanExpired(user)) {
      await User.findByIdAndUpdate(user._id, BAN_ACTIONS.liftBan(user));
      return next();
    }

    if (user.status === 'banned') {
      return res.status(403).json({
        message: '账户已被永久封禁',
        banType: 'permanent',
        banReason: user.banReason
      });
    }

    if (user.status === 'restricted') {
      return res.status(403).json({
        message: '账户处于临时限制状态',
        banType: user.banType,
        banEndAt: user.banEndAt,
        banReason: user.banReason
      });
    }

    next();
  } catch (error) {
    console.error('检查封禁状态错误:', error);
    res.status(500).json({ message: '检查账户状态失败' });
  }
};

const getCurrentUserRestrictions = async (req, res, next) => {
  try {
    if (!req.user) {
      req.userRestrictions = null;
      return next();
    }

    const user = await User.findById(req.user._id).select(
      '_id restrictions isDemoted status banType banEndAt banReason postFrequencyLimit commentFrequencyLimit'
    );

    if (!user) {
      req.userRestrictions = null;
      return next();
    }

    const allRestrictions = PERMISSION_CHECKS.checkAllRestrictions(user);
    
    req.userRestrictions = {
      restrictions: user.restrictions,
      isDemoted: user.isDemoted,
      status: user.status,
      banType: user.banType,
      banEndAt: user.banEndAt,
      banReason: user.banReason,
      actionRestrictions: allRestrictions,
      postFrequencyLimit: user.postFrequencyLimit,
      commentFrequencyLimit: user.commentFrequencyLimit
    };

    next();
  } catch (error) {
    console.error('获取用户限制错误:', error);
    req.userRestrictions = null;
    next();
  }
};

const incrementDailyCounter = (actionType) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return next();
      }

      const updates = DAILY_COUNTER_RESET.incrementCounter(req.user, actionType);
      
      if (Object.keys(updates).length > 0) {
        await User.findByIdAndUpdate(req.user._id, updates);
      }

      next();
    } catch (error) {
      console.error('更新每日计数器错误:', error);
      next();
    }
  };
};

module.exports = {
  checkRestriction,
  canPost,
  canComment,
  canPrivateMessage,
  canLike,
  canCollect,
  canEditProfile,
  canReport,
  checkBanStatus,
  getCurrentUserRestrictions,
  incrementDailyCounter
};
