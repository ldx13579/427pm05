const mongoose = require('mongoose');
const { Comment, Post, User, Like } = require('../models');
const { xss } = require('../utils/security');
const { analyzeContent, shouldAutoHide, needsReview, shouldEnterCoolingPeriod } = require('../utils/contentAnalysis');
const { addHarmonyReputation } = require('../utils/reputation');

const createComment = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      let { content, postId, parentId, replyToId } = req.body;

      const MAX_CONTENT_LENGTH = 2000;
      const MIN_CONTENT_LENGTH = 1;

      if (!content || typeof content !== 'string') {
        return res.status(400).json({ message: '评论内容不能为空' });
      }

      content = content.trim();

      if (content.length < MIN_CONTENT_LENGTH) {
        return res.status(400).json({ message: '评论内容不能为空' });
      }

      if (content.length > MAX_CONTENT_LENGTH) {
        return res.status(400).json({
          message: `评论内容不能超过 ${MAX_CONTENT_LENGTH} 个字符（当前：${content.length} 个字符）`
        });
      }

      const sanitizedContent = xss.sanitizeText(content);
      if (sanitizedContent.trim().length === 0) {
        return res.status(400).json({ message: '评论内容包含无效内容' });
      }

      const post = await Post.findById(postId).session(session);
      if (!post || post.status !== 'published') {
        return res.status(404).json({ message: '帖子不存在' });
      }

      if (post.isLocked) {
        return res.status(403).json({ message: '该帖子已禁止评论' });
      }

      const contentAnalysis = analyzeContent(sanitizedContent);

      let moderationStatus = 'auto_approved';
      let commentStatus = 'published';
      let isAutoHidden = false;
      let autoHiddenReason = '';

      if (contentAnalysis.isAggressive) {
        if (shouldAutoHide(contentAnalysis.aggressiveScore)) {
          moderationStatus = 'pending_review';
          commentStatus = 'hidden';
          isAutoHidden = true;
          autoHiddenReason = '内容检测到攻击性语言，已自动隐藏';
        } else if (needsReview(contentAnalysis.aggressiveScore)) {
          moderationStatus = 'pending_review';
        }
      }

      if (post.isCooling && !contentAnalysis.isAggressive) {
        moderationStatus = 'pending_review';
        commentStatus = 'hidden';
      }

      let parentComment = null;
      if (parentId) {
        parentComment = await Comment.findById(parentId).session(session);
        if (!parentComment || parentComment.status !== 'published') {
          return res.status(404).json({ message: '上级评论不存在' });
        }

        if (parentComment.postId.toString() !== postId) {
          return res.status(400).json({ message: '评论不属于该帖子' });
        }
      }

      if (replyToId && !parentId) {
        return res.status(400).json({ message: '回复必须指定父评论' });
      }

      const commentData = {
        content: sanitizedContent,
        postId,
        authorId: req.user._id,
        parentId: parentId || null,
        replyToId: replyToId || null,
        status: commentStatus,
        moderationStatus,
        isAggressive: contentAnalysis.isAggressive,
        aggressiveScore: contentAnalysis.aggressiveScore,
        aggressiveTypes: contentAnalysis.aggressiveTypes,
        detectedBy: contentAnalysis.detectedBy,
        originalContent: content,
        isAutoHidden,
        autoHiddenReason,
        ip: req.ip || '',
        userAgent: req.get('User-Agent') || ''
      };

      const comment = await Comment.create(
        [commentData],
        { session }
      );

      const newComment = comment[0];

      const currentAggressiveCount = await Comment.countDocuments({
        postId,
        isAggressive: true
      }).session(session);

      const totalCommentsCount = await Comment.countDocuments({
        postId
      }).session(session);

      const newAggressiveCount = contentAnalysis.isAggressive 
        ? currentAggressiveCount + 1 
        : currentAggressiveCount;

      const newTotalCommentsCount = totalCommentsCount + 1;

      const currentReportsCount = post.reportsCount || 0;

      const coolingCheck = shouldEnterCoolingPeriod({
        aggressiveCommentsCount: newAggressiveCount,
        reportsCount: currentReportsCount,
        commentsCount: newTotalCommentsCount
      });

      if (coolingCheck.shouldCool && !post.isCooling) {
        const durationMs = (coolingCheck.durationHours || 24) * 60 * 60 * 1000;
        await Post.findByIdAndUpdate(
          postId,
          {
            $set: {
              isCooling: true,
              coolingReason: coolingCheck.reason,
              coolingTriggerType: coolingCheck.triggerType,
              coolingTriggerCount: coolingCheck.triggerCount,
              coolingStartedAt: new Date(),
              coolingEndAt: new Date(Date.now() + durationMs),
              isAuthorEditDisabled: true,
              aggressiveCommentsCount: newAggressiveCount
            }
          },
          { session }
        );
      } else {
        await Post.findByIdAndUpdate(
          postId,
          { $set: { aggressiveCommentsCount: newAggressiveCount } },
          { session }
        );
      }

      if (moderationStatus !== 'pending_review') {
        await Post.findByIdAndUpdate(
          postId,
          {
            $inc: { commentsCount: 1 },
            lastCommentedAt: Date.now()
          },
          { session }
        );

        await User.findByIdAndUpdate(
          req.user._id,
          { $inc: { commentsCount: 1 } },
          { session }
        );

        if (parentComment) {
          await Comment.findByIdAndUpdate(
            parentId,
            { $inc: { repliesCount: 1 } },
            { session }
          );
        }
      }

      await newComment.populate([
        { path: 'authorId', select: 'username avatar role' },
        { path: 'replyToId', select: 'username avatar' }
      ]);

      if (moderationStatus === 'pending_review') {
        res.status(201).json({
          message: '评论已提交，正在等待审核',
          comment: newComment,
          needsReview: true,
          isCooling: post.isCooling
        });
      } else {
        res.status(201).json({
          message: '评论成功',
          comment: newComment
        });
      }
    });
  } catch (error) {
    console.error('创建评论错误:', error);
    res.status(500).json({ message: '评论失败' });
  } finally {
    await session.endSession();
  }
};

const getPostComments = async (req, res) => {
  try {
    const { postId } = req.params;
    const { page = 1, limit = 20, sort = 'new' } = req.query;

    const post = await Post.findById(postId);
    if (!post || post.status !== 'published') {
      return res.status(404).json({ message: '帖子不存在' });
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const query = {
      postId,
      status: 'published',
      parentId: null
    };

    let sortOption = { isTop: -1, createdAt: 1 };
    if (sort === 'hot') {
      sortOption = { likesCount: -1, createdAt: -1 };
    } else if (sort === 'old') {
      sortOption = { createdAt: 1 };
    } else if (sort === 'new') {
      sortOption = { createdAt: -1 };
    }

    const total = await Comment.countDocuments(query);

    const comments = await Comment.aggregate([
      {
        $match: query
      },
      {
        $sort: sortOption
      },
      {
        $skip: (options.page - 1) * options.limit
      },
      {
        $limit: options.limit
      },
      {
        $lookup: {
          from: 'users',
          localField: 'authorId',
          foreignField: '_id',
          as: 'author'
        }
      },
      {
        $unwind: {
          path: '$author',
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $lookup: {
          from: 'comments',
          let: { commentId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$parentId', '$$commentId'] },
                    { $eq: ['$status', 'published'] }
                  ]
                }
              }
            },
            { $sort: { createdAt: 1 } },
            { $limit: 3 },
            {
              $lookup: {
                from: 'users',
                localField: 'authorId',
                foreignField: '_id',
                as: 'author'
              }
            },
            {
              $unwind: {
                path: '$author',
                preserveNullAndEmptyArrays: true
              }
            },
            {
              $lookup: {
                from: 'users',
                localField: 'replyToId',
                foreignField: '_id',
                as: 'replyTo'
              }
            },
            {
              $unwind: {
                path: '$replyTo',
                preserveNullAndEmptyArrays: true
              }
            },
            {
              $project: {
                _id: 1,
                content: 1,
                postId: 1,
                authorId: 1,
                parentId: 1,
                replyToId: 1,
                likesCount: 1,
                repliesCount: 1,
                status: 1,
                isTop: 1,
                createdAt: 1,
                updatedAt: 1,
                'author._id': 1,
                'author.username': 1,
                'author.avatar': 1,
                'author.role': 1,
                'replyTo._id': 1,
                'replyTo.username': 1,
                'replyTo.avatar': 1
              }
            }
          ],
          as: 'recentReplies'
        }
      },
      {
        $project: {
          _id: 1,
          content: 1,
          postId: 1,
          authorId: 1,
          parentId: 1,
          replyToId: 1,
          likesCount: 1,
          repliesCount: 1,
          status: 1,
          isTop: 1,
          createdAt: 1,
          updatedAt: 1,
          'author._id': 1,
          'author.username': 1,
          'author.avatar': 1,
          'author.role': 1,
          recentReplies: 1
        }
      }
    ]);

    const commentsWithLiked = await Promise.all(comments.map(async (comment) => {
      let isLiked = false;
      if (req.user) {
        isLiked = await Like.exists({
          userId: req.user._id,
          targetType: 'comment',
          targetId: comment._id
        });
      }

      return {
        ...comment,
        authorId: comment.author,
        isLiked: !!isLiked
      };
    }));

    res.status(200).json({
      comments: commentsWithLiked,
      totalComments: post.commentsCount,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取评论列表错误:', error);
    res.status(500).json({ message: '获取评论列表失败' });
  }
};

const getCommentReplies = async (req, res) => {
  try {
    const { commentId } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const parentComment = await Comment.findById(commentId);
    if (!parentComment || parentComment.status !== 'published') {
      return res.status(404).json({ message: '评论不存在' });
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const query = {
      parentId: commentId,
      status: 'published'
    };

    const replies = await Comment.find(query)
      .sort({ createdAt: 1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate([
        { path: 'authorId', select: 'username avatar role' },
        { path: 'replyToId', select: 'username avatar' }
      ]);

    const total = await Comment.countDocuments(query);

    const repliesWithLiked = await Promise.all(replies.map(async (reply) => {
      let isLiked = false;
      if (req.user) {
        isLiked = await Like.exists({
          userId: req.user._id,
          targetType: 'comment',
          targetId: reply._id
        });
      }

      return {
        ...reply.toObject(),
        isLiked: !!isLiked
      };
    }));

    res.status(200).json({
      replies: repliesWithLiked,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取评论回复错误:', error);
    res.status(500).json({ message: '获取回复失败' });
  }
};

const updateComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    let { content } = req.body;

    const MAX_CONTENT_LENGTH = 2000;

    if (!content || typeof content !== 'string') {
      return res.status(400).json({ message: '评论内容不能为空' });
    }

    content = content.trim();

    if (content.length === 0) {
      return res.status(400).json({ message: '评论内容不能为空' });
    }

    if (content.length > MAX_CONTENT_LENGTH) {
      return res.status(400).json({
        message: `评论内容不能超过 ${MAX_CONTENT_LENGTH} 个字符`
      });
    }

    const sanitizedContent = xss.sanitizeText(content);
    if (sanitizedContent.trim().length === 0) {
      return res.status(400).json({ message: '评论内容包含无效内容' });
    }

    const comment = await Comment.findById(commentId);

    if (!comment || comment.status !== 'published') {
      return res.status(404).json({ message: '评论不存在' });
    }

    if (comment.authorId.toString() !== req.user._id.toString() &&
        req.user.role !== 'admin' &&
        req.user.role !== 'moderator') {
      return res.status(403).json({ message: '无权编辑此评论' });
    }

    comment.content = sanitizedContent;
    await comment.save();

    await comment.populate([
      { path: 'authorId', select: 'username avatar role' },
      { path: 'replyToId', select: 'username avatar' }
    ]);

    res.status(200).json({
      message: '评论更新成功',
      comment
    });
  } catch (error) {
    console.error('更新评论错误:', error);
    res.status(500).json({ message: '更新评论失败' });
  }
};

const deleteComment = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { commentId } = req.params;

      const comment = await Comment.findById(commentId).session(session);

      if (!comment) {
        return res.status(404).json({ message: '评论不存在' });
      }

      if (comment.status === 'deleted') {
        return res.status(400).json({ message: '评论已被删除' });
      }

      if (comment.authorId.toString() !== req.user._id.toString() &&
          req.user.role !== 'admin' &&
          req.user.role !== 'moderator') {
        return res.status(403).json({ message: '无权删除此评论' });
      }

      const replies = await Comment.find(
        {
          $or: [
            { parentId: commentId, status: 'published' },
            { _id: commentId }
          ]
        },
        '_id authorId'
      ).session(session);

      const allCommentIds = replies.map(r => r._id);
      const deletedCount = allCommentIds.length;

      await Comment.updateMany(
        { _id: { $in: allCommentIds }, status: 'published' },
        { $set: { status: 'deleted' } },
        { session }
      );

      await Like.deleteMany(
        {
          targetType: 'comment',
          targetId: { $in: allCommentIds }
        },
        { session }
      );

      await Post.findByIdAndUpdate(
        comment.postId,
        { $inc: { commentsCount: -deletedCount } },
        { session }
      );

      const uniqueAuthors = [...new Set(replies.map(r => r.authorId?.toString()))];
      for (const authorId of uniqueAuthors) {
        if (authorId) {
          const authorCommentsCount = replies.filter(
            r => r.authorId?.toString() === authorId
          ).length;
          await User.findByIdAndUpdate(
            authorId,
            { $inc: { commentsCount: -authorCommentsCount } },
            { session }
          );
        }
      }

      if (comment.parentId) {
        const parentComment = await Comment.findById(comment.parentId).session(session);
        
        if (parentComment && parentComment.status === 'published') {
          const remainingReplies = await Comment.countDocuments({
            parentId: comment.parentId,
            status: 'published',
            _id: { $ne: commentId }
          }).session(session);

          await Comment.findByIdAndUpdate(
            comment.parentId,
            { $set: { repliesCount: remainingReplies } },
            { session }
          );
        }
      }

      res.status(200).json({
        message: '评论删除成功',
        deletedComments: deletedCount
      });
    });
  } catch (error) {
    console.error('删除评论错误:', error);
    res.status(500).json({ message: '删除评论失败' });
  } finally {
    await session.endSession();
  }
};

const likeComment = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { commentId } = req.params;
      const userId = req.user._id;

      const comment = await Comment.findById(commentId).session(session);
      if (!comment || comment.status !== 'published') {
        return res.status(404).json({ message: '评论不存在' });
      }

      const existingLike = await Like.findOne({
        userId,
        targetType: 'comment',
        targetId: commentId
      }).session(session);

      if (existingLike) {
        const deleteResult = await Like.deleteOne({
          _id: existingLike._id
        }).session(session);

        if (deleteResult.deletedCount > 0) {
          const updatedComment = await Comment.findByIdAndUpdate(
            commentId,
            { $inc: { likesCount: -1 } },
            { new: true, session }
          );

          res.status(200).json({
            message: '已取消点赞',
            liked: false,
            likesCount: updatedComment ? updatedComment.likesCount : Math.max(0, comment.likesCount - 1)
          });
        } else {
          res.status(400).json({ message: '取消点赞失败，请重试' });
        }
      } else {
        const updateResult = await Like.findOneAndUpdate(
          {
            userId,
            targetType: 'comment',
            targetId: commentId
          },
          {
            $setOnInsert: {
              userId,
              targetType: 'comment',
              targetId: commentId,
              createdAt: new Date()
            }
          },
          {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
            session
          }
        );

        if (updateResult) {
          const updatedComment = await Comment.findByIdAndUpdate(
            commentId,
            { $inc: { likesCount: 1 } },
            { new: true, session }
          );

          res.status(200).json({
            message: '点赞成功',
            liked: true,
            likesCount: updatedComment ? updatedComment.likesCount : comment.likesCount + 1
          });
        } else {
          res.status(400).json({ message: '点赞失败，请重试' });
        }
      }
    });
  } catch (error) {
    console.error('点赞评论错误:', error);
    if (error.code === 11000) {
      res.status(400).json({ message: '已经点赞过了' });
    } else {
      res.status(500).json({ message: '操作失败' });
    }
  } finally {
    await session.endSession();
  }
};

const toggleTop = async (req, res) => {
  try {
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId);

    if (!comment || comment.status !== 'published') {
      return res.status(404).json({ message: '评论不存在' });
    }

    if (comment.parentId) {
      return res.status(400).json({ message: '只能置顶一级评论' });
    }

    comment.isTop = !comment.isTop;
    await comment.save();

    res.status(200).json({
      message: comment.isTop ? '评论已置顶' : '评论已取消置顶',
      isTop: comment.isTop
    });
  } catch (error) {
    console.error('置顶评论错误:', error);
    res.status(500).json({ message: '操作失败' });
  }
};

const getPendingReviews = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      postId, 
      isAggressive,
      sortBy = 'createdAt',
      sortOrder = 'asc'
    } = req.query;

    const query = {
      moderationStatus: 'pending_review'
    };

    if (postId) query.postId = postId;
    if (isAggressive !== undefined) query.isAggressive = isAggressive === 'true';

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const total = await Comment.countDocuments(query);

    const comments = await Comment.find(query)
      .sort(sortOptions)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate([
        { path: 'authorId', select: 'username avatar role' },
        { path: 'postId', select: 'title status' }
      ]);

    const stats = {
      totalPending: total,
      totalAggressive: await Comment.countDocuments({ 
        moderationStatus: 'pending_review', 
        isAggressive: true 
      }),
      totalCooling: await Comment.countDocuments({ 
        moderationStatus: 'pending_review' 
      })
    };

    res.status(200).json({
      comments,
      stats,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取待审核评论错误:', error);
    res.status(500).json({ message: '获取待审核评论失败' });
  }
};

const approveComment = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { commentId } = req.params;
      const { reason } = req.body;
      const reviewerId = req.user._id;

      const comment = await Comment.findById(commentId).session(session);

      if (!comment) {
        return res.status(404).json({ message: '评论不存在' });
      }

      if (comment.moderationStatus !== 'pending_review') {
        return res.status(400).json({ message: '此评论不在待审核状态' });
      }

      comment.moderationStatus = 'approved';
      comment.status = 'published';
      comment.reviewedBy = reviewerId;
      comment.reviewedAt = new Date();
      comment.reviewReason = reason || '审核通过';
      await comment.save({ session });

      const post = await Post.findById(comment.postId).session(session);
      if (post) {
        await Post.findByIdAndUpdate(
          comment.postId,
          { 
            $inc: { commentsCount: 1 },
            $set: { lastCommentedAt: Date.now() }
          },
          { session }
        );

        await User.findByIdAndUpdate(
          comment.authorId,
          { $inc: { commentsCount: 1 } },
          { session }
        );

        if (comment.parentId) {
          await Comment.findByIdAndUpdate(
            comment.parentId,
            { $inc: { repliesCount: 1 } },
            { session }
          );
        }
      }

      res.status(200).json({
        message: '评论审核通过，已发布',
        comment: {
          _id: comment._id,
          moderationStatus: comment.moderationStatus,
          reviewedAt: comment.reviewedAt
        }
      });
    });
  } catch (error) {
    console.error('审核通过评论错误:', error);
    res.status(500).json({ message: '审核操作失败' });
  } finally {
    await session.endSession();
  }
};

const rejectComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const { reason } = req.body;
    const reviewerId = req.user._id;

    const comment = await Comment.findById(commentId);

    if (!comment) {
      return res.status(404).json({ message: '评论不存在' });
    }

    if (comment.moderationStatus !== 'pending_review') {
      return res.status(400).json({ message: '此评论不在待审核状态' });
    }

    comment.moderationStatus = 'rejected';
    comment.status = 'hidden';
    comment.reviewedBy = reviewerId;
    comment.reviewedAt = new Date();
    comment.reviewReason = reason || '审核驳回';
    await comment.save();

    res.status(200).json({
      message: '评论已驳回',
      comment: {
        _id: comment._id,
        moderationStatus: comment.moderationStatus,
        reviewedAt: comment.reviewedAt
      }
    });
  } catch (error) {
    console.error('驳回评论错误:', error);
    res.status(500).json({ message: '操作失败' });
  }
};

module.exports = {
  createComment,
  getPostComments,
  getCommentReplies,
  updateComment,
  deleteComment,
  likeComment,
  toggleTop,
  getPendingReviews,
  approveComment,
  rejectComment
};
