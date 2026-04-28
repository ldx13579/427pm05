const mongoose = require('mongoose');
const Report = require('../models/Report');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const User = require('../models/User');
const { shouldEnterCoolingPeriod, MODERATION_THRESHOLDS } = require('../utils/contentAnalysis');
const { addHarmonyReputation } = require('../utils/reputation');

const createReport = async (req, res) => {
  try {
    const { targetType, targetId, reason, description, evidence, isAnonymous } = req.body;
    const reporterId = req.user._id;

    const validTargetTypes = ['post', 'comment', 'user'];
    if (!validTargetTypes.includes(targetType)) {
      return res.status(400).json({ message: '无效的举报类型' });
    }

    const validReasons = [
      'spam', 'harassment', 'hate_speech', 'violence',
      'explicit_content', 'misinformation', 'impersonation', 'other'
    ];
    if (!validReasons.includes(reason)) {
      return res.status(400).json({ message: '无效的举报原因' });
    }

    const existingReport = await Report.findOne({
      reporterId,
      targetType,
      targetId,
      status: { $in: ['pending', 'reviewing'] }
    });

    if (existingReport) {
      return res.status(400).json({ message: '您已举报过此内容，请勿重复举报' });
    }

    const session = await mongoose.startSession();
    let report;

    try {
      await session.withTransaction(async () => {
        report = await Report.create([{
          reporterId,
          targetType,
          targetId,
          reason,
          description: description || '',
          evidence: evidence || [],
          isAnonymous: isAnonymous || false,
          ip: req.ip || '',
          userAgent: req.get('User-Agent') || ''
        }], { session });

        report = report[0];

        if (targetType === 'post') {
          await Post.findByIdAndUpdate(
            targetId,
            {
              $inc: { reportsCount: 1 },
              $push: {
                recentReports: {
                  $each: [report._id],
                  $slice: -10
                }
              }
            },
            { session }
          );

          const post = await Post.findById(targetId).session(session);
          if (post) {
            const coolingCheck = shouldEnterCoolingPeriod(post);
            
            if (coolingCheck.shouldCool && !post.isCooling) {
              await Post.findByIdAndUpdate(
                targetId,
                {
                  $set: {
                    isCooling: true,
                    coolingReason: coolingCheck.reason,
                    coolingStartedAt: new Date(),
                    coolingEndAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                    isAuthorEditDisabled: true
                  }
                },
                { session }
              );
            }
          }
        } else if (targetType === 'comment') {
          await Comment.findByIdAndUpdate(
            targetId,
            { $inc: { reportsCount: 1 } },
            { session }
          );

          const comment = await Comment.findById(targetId).session(session);
          if (comment && comment.postId) {
            const post = await Post.findById(comment.postId).session(session);
            if (post) {
              const coolingCheck = shouldEnterCoolingPeriod(post);
              
              if (coolingCheck.shouldCool && !post.isCooling) {
                await Post.findByIdAndUpdate(
                  comment.postId,
                  {
                    $set: {
                      isCooling: true,
                      coolingReason: coolingCheck.reason,
                      coolingStartedAt: new Date(),
                      coolingEndAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                      isAuthorEditDisabled: true
                    }
                  },
                  { session }
                );
              }
            }
          }
        }
      });
    } finally {
      await session.endSession();
    }

    res.status(201).json({
      message: '举报提交成功',
      report: {
        _id: report._id,
        targetType: report.targetType,
        targetId: report.targetId,
        reason: report.reason,
        status: report.status,
        createdAt: report.createdAt
      }
    });
  } catch (error) {
    console.error('创建举报错误:', error);
    res.status(500).json({ message: '提交举报失败' });
  }
};

const getReports = async (req, res) => {
  try {
    const { status, targetType, reason, page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

    const query = {};
    if (status) query.status = status;
    if (targetType) query.targetType = targetType;
    if (reason) query.reason = reason;

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: sortOptions
    };

    const total = await Report.countDocuments(query);

    const reports = await Report.find(query)
      .sort(options.sort)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate('reporterId', 'username avatar role')
      .populate('handledBy', 'username avatar role');

    const reportsWithTargets = await Promise.all(
      reports.map(async (report) => {
        let target = null;
        try {
          if (report.targetType === 'post') {
            target = await Post.findById(report.targetId).select('_id title authorId status');
            if (target) {
              await target.populate('authorId', 'username avatar');
            }
          } else if (report.targetType === 'comment') {
            target = await Comment.findById(report.targetId).select('_id content authorId postId status');
            if (target) {
              await target.populate('authorId', 'username avatar');
              await target.populate('postId', '_id title');
            }
          } else if (report.targetType === 'user') {
            target = await User.findById(report.targetId).select('_id username avatar role status');
          }
        } catch (e) {
          console.error('获取举报目标错误:', e);
        }
        return { ...report.toObject(), target };
      })
    );

    res.status(200).json({
      reports: reportsWithTargets,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取举报列表错误:', error);
    res.status(500).json({ message: '获取举报列表失败' });
  }
};

const getReportById = async (req, res) => {
  try {
    const { reportId } = req.params;

    const report = await Report.findById(reportId)
      .populate('reporterId', 'username avatar role')
      .populate('handledBy', 'username avatar role');

    if (!report) {
      return res.status(404).json({ message: '举报不存在' });
    }

    let target = null;
    try {
      if (report.targetType === 'post') {
        target = await Post.findById(report.targetId)
          .select('_id title content authorId status images tags')
          .populate('authorId', 'username avatar');
      } else if (report.targetType === 'comment') {
        target = await Comment.findById(report.targetId)
          .select('_id content authorId postId status createdAt')
          .populate('authorId', 'username avatar')
          .populate('postId', '_id title');
      } else if (report.targetType === 'user') {
        target = await User.findById(report.targetId)
          .select('_id username avatar role bio status postsCount commentsCount createdAt');
      }
    } catch (e) {
      console.error('获取举报目标错误:', e);
    }

    res.status(200).json({
      report: { ...report.toObject(), target }
    });
  } catch (error) {
    console.error('获取举报详情错误:', error);
    res.status(500).json({ message: '获取举报详情失败' });
  }
};

const handleReport = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { reportId } = req.params;
      const { action, reason, punishment } = req.body;
      const handledBy = req.user._id;

      const report = await Report.findById(reportId).session(session);

      if (!report) {
        return res.status(404).json({ message: '举报不存在' });
      }

      if (report.status === 'resolved' || report.status === 'dismissed') {
        return res.status(400).json({ message: '此举报已处理' });
      }

      let target = null;
      if (report.targetType === 'post') {
        target = await Post.findById(report.targetId).session(session);
      } else if (report.targetType === 'comment') {
        target = await Comment.findById(report.targetId).session(session);
      } else if (report.targetType === 'user') {
        target = await User.findById(report.targetId).session(session);
      }

      report.status = action === 'approve' ? 'resolved' : 'dismissed';
      report.handledBy = handledBy;
      report.handledAt = new Date();
      report.handleResult = reason || '';

      await report.save({ session });

      if (action === 'approve') {
        await addHarmonyReputation(report.reporterId, 'report_valid', {
          session,
          referenceType: 'report',
          referenceId: report._id,
          grantedBy: handledBy,
          description: '有效举报获得声望'
        });

        if (punishment && target) {
          if (report.targetType === 'post' && punishment === 'hide') {
            target.status = 'hidden';
            await target.save({ session });
          } else if (report.targetType === 'post' && punishment === 'delete') {
            target.status = 'deleted';
            await target.save({ session });
          } else if (report.targetType === 'comment' && punishment === 'hide') {
            target.status = 'hidden';
            await target.save({ session });
          } else if (report.targetType === 'comment' && punishment === 'delete') {
            target.status = 'deleted';
            await target.save({ session });
          } else if (report.targetType === 'user' && punishment === 'warn') {
            const warning = {
              reason: '违反社区规则',
              description: reason || '举报核实',
              issuedBy: handledBy,
              referenceType: 'report',
              referenceId: report._id,
              expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
            };
            target.warnings = target.warnings || [];
            target.warnings.push(warning);
            target.warningsCount = (target.warningsCount || 0) + 1;
            target.lastWarningAt = new Date();
            await target.save({ session });
          } else if (report.targetType === 'user' && punishment === 'ban_temp') {
            target.status = 'restricted';
            target.banType = 'temporary';
            target.banReason = reason || '违反社区规则';
            target.banStartedAt = new Date();
            target.banEndAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
            target.bannedBy = handledBy;
            await target.save({ session });
          } else if (report.targetType === 'user' && punishment === 'ban_perm') {
            target.status = 'banned';
            target.banType = 'permanent';
            target.banReason = reason || '严重违反社区规则';
            target.banStartedAt = new Date();
            target.bannedBy = handledBy;
            await target.save({ session });
          }
        }
      } else {
        await addHarmonyReputation(report.reporterId, 'report_invalid', {
          session,
          referenceType: 'report',
          referenceId: report._id,
          grantedBy: handledBy,
          description: '无效举报扣除声望'
        });
      }

      res.status(200).json({
        message: action === 'approve' ? '举报已通过审核' : '举报已驳回',
        report: {
          _id: report._id,
          status: report.status,
          handledAt: report.handledAt
        }
      });
    });
  } catch (error) {
    console.error('处理举报错误:', error);
    res.status(500).json({ message: '处理举报失败' });
  } finally {
    await session.endSession();
  }
};

const getMyReports = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const userId = req.user._id;

    const query = { reporterId: userId };
    if (status) query.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const total = await Report.countDocuments(query);

    const reports = await Report.find(query)
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .select('-evidence -ip -userAgent');

    const reportsWithTargets = await Promise.all(
      reports.map(async (report) => {
        let targetInfo = null;
        try {
          if (report.targetType === 'post') {
            const post = await Post.findById(report.targetId).select('_id title');
            targetInfo = post ? { _id: post._id, title: post.title } : null;
          } else if (report.targetType === 'comment') {
            const comment = await Comment.findById(report.targetId).select('_id content');
            targetInfo = comment ? { _id: comment._id, preview: comment.content.substring(0, 50) } : null;
          } else if (report.targetType === 'user') {
            const user = await User.findById(report.targetId).select('_id username');
            targetInfo = user ? { _id: user._id, username: user.username } : null;
          }
        } catch (e) {
          console.error('获取举报目标信息错误:', e);
        }
        return { ...report.toObject(), targetInfo };
      })
    );

    res.status(200).json({
      reports: reportsWithTargets,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取我的举报错误:', error);
    res.status(500).json({ message: '获取举报记录失败' });
  }
};

const getPendingCount = async (req, res) => {
  try {
    const count = await Report.countDocuments({
      status: { $in: ['pending', 'reviewing'] }
    });

    res.status(200).json({ pendingCount: count });
  } catch (error) {
    console.error('获取待处理举报数量错误:', error);
    res.status(500).json({ message: '获取统计失败' });
  }
};

module.exports = {
  createReport,
  getReports,
  getReportById,
  handleReport,
  getMyReports,
  getPendingCount
};
