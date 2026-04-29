const mongoose = require('mongoose');
const ReputationLog = require('../models/ReputationLog');
const User = require('../models/User');

const REPUTATION_RULES = {
  technical: {
    post_featured: { points: 50, description: '帖子被加精' },
    post_quality: { points: 30, description: '帖子被标记为高质量' },
    post_high_likes: { points: 20, description: '帖子获得大量点赞' },
    technical_answer: { points: 15, description: '提供技术解答' },
    code_contribution: { points: 25, description: '贡献代码' },
    bug_report: { points: 10, description: '有效Bug报告' },
    documentation: { points: 20, description: '优质文档' },
    tutorial: { points: 35, description: '优质教程' },
    achievement_unlocked: { points: 15, description: '成就解锁' },
    report_invalid: { points: -10, description: '无效举报' },
    spam_behavior: { points: -30, description: '垃圾内容' },
    harassment: { points: -50, description: '骚扰行为' }
  },
  harmony: {
    moderation_fair: { points: 30, description: '公正仲裁纠纷' },
    report_valid: { points: 10, description: '有效举报' },
    dispute_resolved_fair: { points: 25, description: '公平解决纠纷' },
    helpful_comment: { points: 5, description: '有益评论' },
    community_help: { points: 15, description: '帮助社区成员' },
    positive_interaction: { points: 3, description: '积极互动' },
    achievement_unlocked: { points: 10, description: '成就解锁' },
    moderation_unfair: { points: -40, description: '不公正仲裁' },
    report_invalid: { points: -5, description: '无效举报' },
    harassment: { points: -60, description: '骚扰行为' },
    spam_behavior: { points: -20, description: '垃圾内容' }
  }
};

const REPUTATION_LEVELS = [
  { level: 1, minTotal: 0, name: '新手' },
  { level: 2, minTotal: 50, name: '社区成员' },
  { level: 3, minTotal: 150, name: '活跃成员' },
  { level: 4, minTotal: 300, name: '贡献者' },
  { level: 5, minTotal: 500, name: '核心成员' },
  { level: 6, minTotal: 800, name: '资深成员' },
  { level: 7, minTotal: 1200, name: '专家' },
  { level: 8, minTotal: 1800, name: '权威' },
  { level: 9, minTotal: 2500, name: '传奇' },
  { level: 10, minTotal: 5000, name: '传说' }
];

const REPUTATION_PERMISSIONS = {
  2: ['custom_avatar'],
  3: ['extended_post_length'],
  4: ['create_polls', 'markdown_advanced'],
  5: ['pin_comments', 'anonymous_posting'],
  6: ['custom_banner', 'quality_tag'],
  7: ['early_access', 'media_upload_large'],
  8: ['quality_tag', 'early_access'],
  9: ['all_permissions'],
  10: ['all_permissions']
};

const addReputation = async (userId, type, reason, options = {}) => {
  const session = await mongoose.startSession();
  
  try {
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      if (!user) {
        throw new Error('用户不存在');
      }

      const rule = REPUTATION_RULES[type]?.[reason];
      if (!rule) {
        throw new Error(`无效的声望规则: ${type} - ${reason}`);
      }

      const change = options.points !== undefined ? options.points : rule.points;
      const description = options.description || rule.description;

      const previousValue = type === 'technical' 
        ? user.technicalReputation 
        : user.harmonyReputation;
      
      const newValue = Math.max(0, previousValue + change);

      if (type === 'technical') {
        user.technicalReputation = newValue;
      } else {
        user.harmonyReputation = newValue;
      }

      user.totalReputation = user.technicalReputation + user.harmonyReputation;

      const reputationLevel = calculateReputationLevel(user.totalReputation);
      if (reputationLevel !== user.reputationLevel) {
        user.reputationLevel = reputationLevel;
        
        const newPermissions = getPermissionsForLevel(reputationLevel);
        const currentPermissions = user.unlockedPermissions || [];
        const permissionsToAdd = newPermissions.filter(
          p => !currentPermissions.includes(p)
        );
        
        if (permissionsToAdd.length > 0) {
          user.unlockedPermissions = [...new Set([...currentPermissions, ...permissionsToAdd])];
        }
      }

      await user.save({ session });

      await ReputationLog.create([{
        userId: user._id,
        type,
        change,
        previousValue,
        newValue,
        reason,
        description,
        referenceType: options.referenceType || null,
        referenceId: options.referenceId || null,
        grantedBy: options.grantedBy || null,
        isAutomated: options.isAutomated !== false,
        isReversible: options.isReversible !== false
      }], { session });

      return {
        userId: user._id,
        type,
        change,
        previousValue,
        newValue,
        newLevel: user.reputationLevel
      };
    });
  } finally {
    await session.endSession();
  }
};

const addTechnicalReputation = async (userId, reason, options = {}) => {
  return addReputation(userId, 'technical', reason, options);
};

const addHarmonyReputation = async (userId, reason, options = {}) => {
  return addReputation(userId, 'harmony', reason, options);
};

const calculateReputationLevel = (totalReputation) => {
  for (let i = REPUTATION_LEVELS.length - 1; i >= 0; i--) {
    if (totalReputation >= REPUTATION_LEVELS[i].minTotal) {
      return REPUTATION_LEVELS[i].level;
    }
  }
  return 1;
};

const getPermissionsForLevel = (level) => {
  const permissions = [];
  for (let i = 1; i <= level; i++) {
    if (REPUTATION_PERMISSIONS[i]) {
      permissions.push(...REPUTATION_PERMISSIONS[i]);
    }
  }
  return [...new Set(permissions)];
};

const hasPermission = (user, permission) => {
  if (!user || !user.unlockedPermissions) return false;
  
  if (user.role === 'admin') return true;
  
  if (user.unlockedPermissions.includes('all_permissions')) return true;
  
  return user.unlockedPermissions.includes(permission);
};

const getReputationSummary = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    return null;
  }

  const levelInfo = REPUTATION_LEVELS.find(l => l.level === user.reputationLevel) || 
                    REPUTATION_LEVELS[0];
  
  const nextLevel = REPUTATION_LEVELS.find(l => l.level === user.reputationLevel + 1);
  
  const progressToNextLevel = nextLevel ? {
    current: user.totalReputation,
    needed: nextLevel.minTotal,
    remaining: Math.max(0, nextLevel.minTotal - user.totalReputation),
    percentage: Math.min(100, Math.round(
      (user.totalReputation / nextLevel.minTotal) * 100
    ))
  } : null;

  const recentLogs = await ReputationLog.find({ userId })
    .sort({ createdAt: -1 })
    .limit(10)
    .populate('grantedBy', 'username avatar');

  return {
    userId: user._id,
    technicalReputation: user.technicalReputation,
    harmonyReputation: user.harmonyReputation,
    totalReputation: user.totalReputation,
    reputationLevel: user.reputationLevel,
    reputationLevelName: levelInfo.name,
    progressToNextLevel,
    unlockedPermissions: user.unlockedPermissions || [],
    reputationTags: user.reputationTags || [],
    recentLogs
  };
};

const calculateReputationForPost = async (post, authorId) => {
  const events = [];

  if (post.isFeatured) {
    events.push({
      type: 'technical',
      reason: 'post_featured',
      options: {
        referenceType: 'post',
        referenceId: post._id,
        description: `帖子"${post.title}"被加精`
      }
    });
  }

  if (post.isQualityPost && post.qualityScore >= 80) {
    events.push({
      type: 'technical',
      reason: 'post_quality',
      options: {
        referenceType: 'post',
        referenceId: post._id,
        description: `帖子"${post.title}"被标记为高质量内容`
      }
    });
  }

  if (post.likesCount >= 100) {
    events.push({
      type: 'technical',
      reason: 'post_high_likes',
      options: {
        referenceType: 'post',
        referenceId: post._id,
        points: Math.min(post.likesCount / 5, 20),
        description: `帖子获得${post.likesCount}个点赞`
      }
    });
  }

  for (const event of events) {
    await addReputation(authorId, event.type, event.reason, event.options);
  }

  return events.length;
};

const reverseReputation = async (logId, reason = 'manual_reversal') => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const log = await ReputationLog.findById(logId).session(session);
      if (!log) {
        throw new Error('声望记录不存在');
      }

      if (!log.isReversible || log.reversedAt) {
        throw new Error('该声望记录不可撤销');
      }

      const user = await User.findById(log.userId).session(session);
      if (!user) {
        throw new Error('用户不存在');
      }

      const reverseChange = -log.change;
      const previousValue = log.type === 'technical' 
        ? user.technicalReputation 
        : user.harmonyReputation;
      
      const newValue = Math.max(0, previousValue + reverseChange);

      if (log.type === 'technical') {
        user.technicalReputation = newValue;
      } else {
        user.harmonyReputation = newValue;
      }

      user.totalReputation = user.technicalReputation + user.harmonyReputation;
      user.reputationLevel = calculateReputationLevel(user.totalReputation);

      await user.save({ session });

      log.reversedAt = new Date();
      log.reversedBy = null;
      await log.save({ session });

      await ReputationLog.create([{
        userId: user._id,
        type: log.type,
        change: reverseChange,
        previousValue,
        newValue,
        reason: 'manual_adjustment',
        description: `撤销之前的声望变动: ${reason}`,
        referenceType: 'reputation_log',
        referenceId: log._id,
        isAutomated: false,
        isReversible: false
      }], { session });

      return {
        reversed: true,
        logId: log._id,
        originalChange: log.change,
        reverseChange
      };
    });
  } finally {
    await session.endSession();
  }
};

module.exports = {
  addReputation,
  addTechnicalReputation,
  addHarmonyReputation,
  calculateReputationLevel,
  getPermissionsForLevel,
  hasPermission,
  getReputationSummary,
  calculateReputationForPost,
  reverseReputation,
  REPUTATION_RULES,
  REPUTATION_LEVELS,
  REPUTATION_PERMISSIONS
};
