const WARNING_THRESHOLDS = {
  MAX_WARNINGS_BEFORE_BAN: 3,
  MAX_WARNINGS_BEFORE_RESTRICTION: 2,
  WARNING_EXPIRY_DAYS: 30,
  
  thresholds: [
    {
      count: 1,
      action: 'warning_only',
      message: '首次警告记录，请遵守社区规则',
      durationDays: 0
    },
    {
      count: 2,
      action: 'comment_restriction',
      message: '累积2次警告，评论功能受限，发帖频率限制',
      durationDays: 7,
      restrictions: {
        canComment: false,
        postFrequencyLimit: 2
      }
    },
    {
      count: 3,
      action: 'temporary_ban',
      message: '累积3次警告，临时封禁7天',
      durationDays: 7,
      restrictions: {
        status: 'restricted',
        banType: 'temporary'
      }
    },
    {
      count: 4,
      action: 'extended_ban',
      message: '累积4次警告，临时封禁30天',
      durationDays: 30,
      restrictions: {
        status: 'restricted',
        banType: 'temporary'
      }
    },
    {
      count: 5,
      action: 'permanent_ban',
      message: '累积5次警告，永久封禁',
      durationDays: null,
      restrictions: {
        status: 'banned',
        banType: 'permanent'
      }
    }
  ],
  
  getThresholdByCount: function(warningCount) {
    if (warningCount <= 0) return null;
    if (warningCount >= this.thresholds.length) {
      return this.thresholds[this.thresholds.length - 1];
    }
    return this.thresholds[warningCount - 1];
  }
};

const FREQUENCY_LIMITS = {
  default: {
    postsPerDay: 10,
    commentsPerDay: 50
  },
  newUser: {
    postsPerDay: 5,
    commentsPerDay: 20
  },
  restrictedUser: {
    postsPerDay: 2,
    commentsPerDay: 5
  },
  trustedUser: {
    postsPerDay: 20,
    commentsPerDay: 100
  }
};

const ACTION_TYPES = {
  warning_only: 'warning_only',
  comment_restriction: 'comment_restriction',
  temporary_ban: 'temporary_ban',
  extended_ban: 'extended_ban',
  permanent_ban: 'permanent_ban'
};

const DAILY_COUNTER_RESET = {
  checkAndReset: function(user, actionType) {
    const today = new Date().toISOString().split('T')[0];
    const updates = {};
    let needsSave = false;

    if (actionType === 'post' || !actionType) {
      const lastPostDate = user.lastPostDate ? 
        new Date(user.lastPostDate).toISOString().split('T')[0] : '';
      
      if (lastPostDate !== today) {
        updates.postsToday = 0;
        updates.lastPostDate = today;
        needsSave = true;
      }
    }

    if (actionType === 'comment' || !actionType) {
      const lastCommentDate = user.lastCommentDate ? 
        new Date(user.lastCommentDate).toISOString().split('T')[0] : '';
      
      if (lastCommentDate !== today) {
        updates.commentsToday = 0;
        updates.lastCommentDate = today;
        needsSave = true;
      }
    }

    return { updates, needsSave, today };
  },

  canPerformAction: function(user, actionType) {
    const today = new Date().toISOString().split('T')[0];

    if (actionType === 'post') {
      const lastPostDate = user.lastPostDate ? 
        new Date(user.lastPostDate).toISOString().split('T')[0] : '';
      
      if (lastPostDate !== today) {
        return { canPerform: true, current: 0, limit: FREQUENCY_LIMITS.default.postsPerDay };
      }

      let limit = user.postFrequencyLimit > 0 ? 
        user.postFrequencyLimit : FREQUENCY_LIMITS.default.postsPerDay;

      if (user.isDemoted || user.status === 'restricted') {
        limit = Math.min(limit, FREQUENCY_LIMITS.restrictedUser.postsPerDay);
      }

      if (user.reputationLevel >= 5) {
        limit = Math.max(limit, FREQUENCY_LIMITS.trustedUser.postsPerDay);
      }

      return {
        canPerform: user.postsToday < limit,
        current: user.postsToday,
        limit,
        remaining: Math.max(0, limit - user.postsToday)
      };
    }

    if (actionType === 'comment') {
      const lastCommentDate = user.lastCommentDate ? 
        new Date(user.lastCommentDate).toISOString().split('T')[0] : '';
      
      if (lastCommentDate !== today) {
        return { canPerform: true, current: 0, limit: FREQUENCY_LIMITS.default.commentsPerDay };
      }

      let limit = user.commentFrequencyLimit > 0 ? 
        user.commentFrequencyLimit : FREQUENCY_LIMITS.default.commentsPerDay;

      if (user.isDemoted || user.status === 'restricted') {
        limit = Math.min(limit, FREQUENCY_LIMITS.restrictedUser.commentsPerDay);
      }

      if (user.reputationLevel >= 5) {
        limit = Math.max(limit, FREQUENCY_LIMITS.trustedUser.commentsPerDay);
      }

      return {
        canPerform: user.commentsToday < limit,
        current: user.commentsToday,
        limit,
        remaining: Math.max(0, limit - user.commentsToday)
      };
    }

    return { canPerform: true };
  },

  incrementCounter: function(user, actionType) {
    const today = new Date().toISOString().split('T')[0];
    const updates = {};

    if (actionType === 'post') {
      const lastPostDate = user.lastPostDate ? 
        new Date(user.lastPostDate).toISOString().split('T')[0] : '';
      
      if (lastPostDate === today) {
        updates.postsToday = (user.postsToday || 0) + 1;
      } else {
        updates.postsToday = 1;
        updates.lastPostDate = today;
      }
      updates.lastPostAt = new Date();
    }

    if (actionType === 'comment') {
      const lastCommentDate = user.lastCommentDate ? 
        new Date(user.lastCommentDate).toISOString().split('T')[0] : '';
      
      if (lastCommentDate === today) {
        updates.commentsToday = (user.commentsToday || 0) + 1;
      } else {
        updates.commentsToday = 1;
        updates.lastCommentDate = today;
      }
      updates.lastCommentAt = new Date();
    }

    return updates;
  }
};

const PERMISSION_CHECKS = {
  actionToPermission: {
    create_post: 'canPost',
    update_post: 'canPost',
    delete_post: 'canPost',
    create_comment: 'canComment',
    update_comment: 'canComment',
    delete_comment: 'canComment',
    send_pm: 'canPrivateMessage',
    like: 'canLike',
    collect: 'canCollect',
    edit_profile: 'canEditProfile',
    report: 'canReport'
  },

  checkPermission: function(user, actionType) {
    const permissionField = this.actionToPermission[actionType];
    
    if (!permissionField) {
      return { allowed: true };
    }

    if (!user.restrictions) {
      return { allowed: true };
    }

    const allowed = user.restrictions[permissionField] !== false;
    
    return {
      allowed,
      permission: permissionField
    };
  },

  checkAllRestrictions: function(user) {
    const restrictions = user.restrictions || {};
    const result = {};
    
    Object.entries(this.actionToPermission).forEach(([action, perm]) => {
      result[action] = restrictions[perm] !== false;
    });
    
    return result;
  }
};

const BAN_ACTIONS = {
  applyTemporaryBan: function(user, options = {}) {
    const durationDays = options.durationDays || 7;
    const now = new Date();
    const endDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

    return {
      status: 'restricted',
      banType: 'temporary',
      banReason: options.reason || '违反社区规则',
      banStartedAt: now,
      banEndAt: endDate,
      bannedBy: options.bannedBy || null,
      restrictions: {
        canPost: false,
        canComment: false,
        canPrivateMessage: false
      }
    };
  },

  applyPermanentBan: function(user, options = {}) {
    return {
      status: 'banned',
      banType: 'permanent',
      banReason: options.reason || '严重违反社区规则',
      banStartedAt: new Date(),
      banEndAt: null,
      bannedBy: options.bannedBy || null,
      restrictions: {
        canPost: false,
        canComment: false,
        canPrivateMessage: false,
        canLike: false,
        canCollect: false,
        canEditProfile: false,
        canReport: false
      }
    };
  },

  applyCommentRestriction: function(user, options = {}) {
    const durationDays = options.durationDays || 7;
    const now = new Date();
    const endDate = durationDays ? 
      new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000) : null;

    return {
      isDemoted: true,
      demotionReason: options.reason || '评论功能受限',
      demotionStartedAt: now,
      demotionEndAt: endDate,
      demotedBy: options.demotedBy || null,
      restrictions: {
        ...user.restrictions,
        canComment: false
      },
      commentFrequencyLimit: 0,
      postFrequencyLimit: options.postFrequencyLimit || 2
    };
  },

  liftBan: function(user) {
    return {
      status: 'active',
      banType: 'none',
      banReason: '',
      banStartedAt: null,
      banEndAt: null,
      bannedBy: null,
      isDemoted: false,
      demotionReason: '',
      demotionStartedAt: null,
      demotionEndAt: null,
      demotedBy: null,
      restrictions: {
        canPost: true,
        canComment: true,
        canPrivateMessage: true,
        canLike: true,
        canCollect: true,
        canEditProfile: true,
        canReport: true
      },
      postFrequencyLimit: 0,
      commentFrequencyLimit: 0
    };
  },

  isBanExpired: function(user) {
    if (user.banType === 'permanent') return false;
    if (user.banType === 'none') return true;
    if (!user.banEndAt) return false;
    
    return new Date() > user.banEndAt;
  }
};

module.exports = {
  WARNING_THRESHOLDS,
  FREQUENCY_LIMITS,
  ACTION_TYPES,
  DAILY_COUNTER_RESET,
  PERMISSION_CHECKS,
  BAN_ACTIONS
};
