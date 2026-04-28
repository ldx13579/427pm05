const { Comment, Post, User, Like } = require('../models');

const createComment = async (req, res) => {
  try {
    const { content, postId, parentId, replyToId } = req.body;

    const post = await Post.findById(postId);
    if (!post || post.status !== 'published') {
      return res.status(404).json({ message: '帖子不存在' });
    }

    if (post.isLocked) {
      return res.status(403).json({ message: '该帖子已禁止评论' });
    }

    let parentComment = null;
    if (parentId) {
      parentComment = await Comment.findById(parentId);
      if (!parentComment || parentComment.status !== 'published') {
        return res.status(404).json({ message: '上级评论不存在' });
      }
    }

    const comment = await Comment.create({
      content,
      postId,
      authorId: req.user._id,
      parentId: parentId || null,
      replyToId: replyToId || null
    });

    await Post.findByIdAndUpdate(postId, {
      $inc: { commentsCount: 1 },
      lastCommentedAt: Date.now()
    });

    await User.findByIdAndUpdate(req.user._id, {
      $inc: { commentsCount: 1 }
    });

    if (parentComment) {
      await Comment.findByIdAndUpdate(parentId, {
        $inc: { repliesCount: 1 }
      });
    }

    await comment.populate([
      { path: 'authorId', select: 'username avatar role' },
      { path: 'replyToId', select: 'username avatar' }
    ]);

    res.status(201).json({
      message: '评论成功',
      comment
    });
  } catch (error) {
    console.error('创建评论错误:', error);
    res.status(500).json({ message: '评论失败' });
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

    const comments = await Comment.find(query)
      .sort(sortOption)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate([
        { path: 'authorId', select: 'username avatar role' }
      ]);

    const total = await Comment.countDocuments({
      postId,
      status: 'published',
      parentId: null
    });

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
        ...comment.toObject(),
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
    const { content } = req.body;

    const comment = await Comment.findById(commentId);

    if (!comment || comment.status !== 'published') {
      return res.status(404).json({ message: '评论不存在' });
    }

    if (comment.authorId.toString() !== req.user._id.toString() &&
        req.user.role !== 'admin' &&
        req.user.role !== 'moderator') {
      return res.status(403).json({ message: '无权编辑此评论' });
    }

    comment.content = content;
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
  try {
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId);

    if (!comment) {
      return res.status(404).json({ message: '评论不存在' });
    }

    if (comment.authorId.toString() !== req.user._id.toString() &&
        req.user.role !== 'admin' &&
        req.user.role !== 'moderator') {
      return res.status(403).json({ message: '无权删除此评论' });
    }

    comment.status = 'deleted';
    await comment.save();

    await Post.findByIdAndUpdate(comment.postId, {
      $inc: { commentsCount: -1 }
    });

    await User.findByIdAndUpdate(comment.authorId, {
      $inc: { commentsCount: -1 }
    });

    if (comment.parentId) {
      await Comment.findByIdAndUpdate(comment.parentId, {
        $inc: { repliesCount: -1 }
      });
    }

    res.status(200).json({
      message: '评论删除成功'
    });
  } catch (error) {
    console.error('删除评论错误:', error);
    res.status(500).json({ message: '删除评论失败' });
  }
};

const likeComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId);
    if (!comment || comment.status !== 'published') {
      return res.status(404).json({ message: '评论不存在' });
    }

    const existingLike = await Like.findOne({
      userId: req.user._id,
      targetType: 'comment',
      targetId: commentId
    });

    if (existingLike) {
      await existingLike.deleteOne();
      await Comment.findByIdAndUpdate(commentId, { $inc: { likesCount: -1 } });
      
      res.status(200).json({
        message: '已取消点赞',
        liked: false,
        likesCount: comment.likesCount - 1
      });
    } else {
      await Like.create({
        userId: req.user._id,
        targetType: 'comment',
        targetId: commentId
      });
      await Comment.findByIdAndUpdate(commentId, { $inc: { likesCount: 1 } });

      res.status(200).json({
        message: '点赞成功',
        liked: true,
        likesCount: comment.likesCount + 1
      });
    }
  } catch (error) {
    console.error('点赞评论错误:', error);
    res.status(500).json({ message: '操作失败' });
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

module.exports = {
  createComment,
  getPostComments,
  getCommentReplies,
  updateComment,
  deleteComment,
  likeComment,
  toggleTop
};
