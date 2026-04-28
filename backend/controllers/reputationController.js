const mongoose = require('mongoose');
const { User, ReputationLog } = require('../models');
const { getReputationSummary, addTechnicalReputation, addHarmonyReputation, REPUTATION_LEVELS, hasPermission } = require('../utils/reputation');

const getMyReputation = async (req, res) => {
  try {
    const userId = req.user._id;
    const summary = await getReputationSummary(userId);

    if (!summary) {
      return res.status(404).json({ message: '用户不存在' });
    }

    res.status(200).json(summary);
  } catch (error) {
    console.error('获取用户声望错误:', error);
    res.status(500).json({ message: '获取声望失败' });
  }
};

const getUserReputation = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId)
      .select('username avatar technicalReputation harmonyReputation totalReputation reputationLevel reputationTags unlockedPermissions');

    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    const levelInfo = REPUTATION_LEVELS.find(l => l.level === user.reputationLevel) || REPUTATION_LEVELS[0];
    const nextLevel = REPUTATION_LEVELS.find(l => l.level === user.reputationLevel + 1);

    const recentLogs = await ReputationLog.find({ userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('grantedBy', 'username avatar');

    res.status(200).json({
      user: {
        _id: user._id,
        username: user.username,
        avatar: user.avatar
      },
      reputation: {
        technicalReputation: user.technicalReputation,
        harmonyReputation: user.harmonyReputation,
        totalReputation: user.totalReputation,
        reputationLevel: user.reputationLevel,
        reputationLevelName: levelInfo.name,
        reputationTags: user.reputationTags || [],
        unlockedPermissions: user.unlockedPermissions || []
      },
      nextLevel: nextLevel ? {
        level: nextLevel.level,
        name: nextLevel.name,
        minTotal: nextLevel.minTotal,
        progress: {
          current: user.totalReputation,
          needed: nextLevel.minTotal,
          remaining: Math.max(0, nextLevel.minTotal - user.totalReputation)
        }
      } : null,
      recentLogs
    });
  } catch (error) {
    console.error('获取用户声望错误:', error);
    res.status(500).json({ message: '获取声望失败' });
  }
};

const getReputationHistory = async (req, res) => {
  try {
    const { page = 1, limit = 20, type } = req.query;
    const userId = req.user._id;

    const query = { userId };
    if (type) query.type = type;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const total = await ReputationLog.countDocuments(query);

    const logs = await ReputationLog.find(query)
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate('grantedBy', 'username avatar');

    const stats = {
      totalGained: 0,
      totalLost: 0,
      technicalGained: 0,
      technicalLost: 0,
      harmonyGained: 0,
      harmonyLost: 0
    };

    logs.forEach(log => {
      if (log.change > 0) {
        stats.totalGained += log.change;
        if (log.type === 'technical') stats.technicalGained += log.change;
        else stats.harmonyGained += log.change;
      } else {
        stats.totalLost += Math.abs(log.change);
        if (log.type === 'technical') stats.technicalLost += Math.abs(log.change);
        else stats.harmonyLost += Math.abs(log.change);
      }
    });

    res.status(200).json({
      logs,
      stats,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取声望历史错误:', error);
    res.status(500).json({ message: '获取声望历史失败' });
  }
};

const grantReputation = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { userId, type, reason, points, description, referenceType, referenceId } = req.body;
      const grantedBy = req.user._id;

      if (req.user.role !== 'admin' && req.user.role !== 'moderator') {
        return res.status(403).json({ message: '无权授予声望' });
      }

      if (!['technical', 'harmony'].includes(type)) {
        return res.status(400).json({ message: '无效的声望类型' });
      }

      if (!points || typeof points !== 'number' || points === 0) {
        return res.status(400).json({ message: '请指定有效的声望点数' });
      }

      const user = await User.findById(userId).session(session);
      if (!user) {
        return res.status(404).json({ message: '用户不存在' });
      }

      if (type === 'technical') {
        await addTechnicalReputation(userId, 'manual_adjustment', {
          session,
          points,
          referenceType,
          referenceId,
          grantedBy,
          isAutomated: false,
          description: description || (points > 0 ? '手动授予声望' : '手动扣除声望')
        });
      } else {
        await addHarmonyReputation(userId, 'manual_adjustment', {
          session,
          points,
          referenceType,
          referenceId,
          grantedBy,
          isAutomated: false,
          description: description || (points > 0 ? '手动授予声望' : '手动扣除声望')
        });
      }

      res.status(200).json({
        message: points > 0 ? '声望授予成功' : '声望扣除成功',
        userId,
        type,
        points
      });
    });
  } catch (error) {
    console.error('授予声望错误:', error);
    res.status(500).json({ message: '操作失败' });
  } finally {
    await session.endSession();
  }
};

const checkPermission = async (req, res) => {
  try {
    const { permission } = req.query;
    const userId = req.user._id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    const hasAccess = hasPermission(user, permission);

    res.status(200).json({
      permission,
      hasAccess,
      userPermissions: user.unlockedPermissions || [],
      userRole: user.role,
      userLevel: user.reputationLevel
    });
  } catch (error) {
    console.error('检查权限错误:', error);
    res.status(500).json({ message: '检查权限失败' });
  }
};

const getLeaderboard = async (req, res) => {
  try {
    const { type = 'total', limit = 20, page = 1 } = req.query;

    const sortField = type === 'technical' ? 'technicalReputation' :
                       type === 'harmony' ? 'harmonyReputation' :
                       'totalReputation';

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const users = await User.find(
      { status: 'active' },
      'username avatar technicalReputation harmonyReputation totalReputation reputationLevel reputationTags'
    )
      .sort({ [sortField]: -1, totalReputation: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit);

    const total = await User.countDocuments({ status: 'active' });

    const leaderboard = users.map((user, index) => ({
      rank: (options.page - 1) * options.limit + index + 1,
      user: {
        _id: user._id,
        username: user.username,
        avatar: user.avatar
      },
      reputation: {
        technical: user.technicalReputation,
        harmony: user.harmonyReputation,
        total: user.totalReputation,
        level: user.reputationLevel,
        tags: user.reputationTags || []
      }
    }));

    let myRank = null;
    if (req.user) {
      const userCount = await User.countDocuments({
        status: 'active',
        [sortField]: { $gt: req.user[sortField] || 0 }
      });
      myRank = userCount + 1;
    }

    res.status(200).json({
      leaderboard,
      myRank,
      type,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取声望排行榜错误:', error);
    res.status(500).json({ message: '获取排行榜失败' });
  }
};

const getReputationRules = async (req, res) => {
  try {
    const { REPUTATION_RULES, REPUTATION_LEVELS, REPUTATION_PERMISSIONS } = require('../utils/reputation');

    res.status(200).json({
      levels: REPUTATION_LEVELS,
      permissions: REPUTATION_PERMISSIONS,
      technicalRules: Object.entries(REPUTATION_RULES.technical).map(([key, value]) => ({
        key,
        ...value
      })),
      harmonyRules: Object.entries(REPUTATION_RULES.harmony).map(([key, value]) => ({
        key,
        ...value
      }))
    });
  } catch (error) {
    console.error('获取声望规则错误:', error);
    res.status(500).json({ message: '获取声望规则失败' });
  }
};

module.exports = {
  getMyReputation,
  getUserReputation,
  getReputationHistory,
  grantReputation,
  checkPermission,
  getLeaderboard,
  getReputationRules
};
