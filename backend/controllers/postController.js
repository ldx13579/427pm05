const marked = require('marked');
const { Post, User, Category, Comment, Like, Collect } = require('../models');

const createPost = async (req, res) => {
  try {
    const { title, content, categoryId, tags, coverImage, images } = req.body;

    const category = await Category.findById(categoryId);
    if (!category) {
      return res.status(400).json({ message: '版块不存在' });
    }

    if (!category.isActive) {
      return res.status(400).json({ message: '该版块已关闭' });
    }

    const htmlContent = marked.parse(content);
    const summary = content.replace(/[#*`\[\]\(\)>\-]/g, '').substring(0, 200);

    const post = await Post.create({
      title,
      content,
      htmlContent,
      summary,
      categoryId,
      authorId: req.user._id,
      tags: tags || [],
      coverImage: coverImage || '',
      images: images || []
    });

    await User.findByIdAndUpdate(req.user._id, {
      $inc: { postsCount: 1 }
    });

    await Category.findByIdAndUpdate(categoryId, {
      $inc: { postsCount: 1 }
    });

    await post.populate([
      { path: 'categoryId', select: 'name slug' },
      { path: 'authorId', select: 'username avatar role' }
    ]);

    res.status(201).json({
      message: '帖子发布成功',
      post
    });
  } catch (error) {
    console.error('创建帖子错误:', error);
    res.status(500).json({ message: '发布帖子失败' });
  }
};

const getPosts = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      categoryId = '', 
      sort = 'new',
      keyword = '',
      userId = '',
      isTop = ''
    } = req.query;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const query = {
      status: 'published'
    };

    if (categoryId) {
      query.categoryId = categoryId;
    }

    if (userId) {
      query.authorId = userId;
    }

    if (isTop === 'true') {
      query.isTop = true;
    }

    if (keyword) {
      query.$text = { $search: keyword };
    }

    let sortOption = { createdAt: -1 };
    switch (sort) {
      case 'hot':
        sortOption = { viewsCount: -1, createdAt: -1 };
        break;
      case 'comments':
        sortOption = { commentsCount: -1, createdAt: -1 };
        break;
      case 'likes':
        sortOption = { likesCount: -1, createdAt: -1 };
        break;
      case 'old':
        sortOption = { createdAt: 1 };
        break;
      default:
        sortOption = { isTop: -1, lastCommentedAt: -1, createdAt: -1 };
    }

    const posts = await Post.find(query)
      .sort(sortOption)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate([
        { path: 'categoryId', select: 'name slug' },
        { path: 'authorId', select: 'username avatar role' }
      ]);

    const total = await Post.countDocuments(query);

    res.status(200).json({
      posts,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取帖子列表错误:', error);
    res.status(500).json({ message: '获取帖子列表失败' });
  }
};

const getPostById = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId)
      .populate([
        { path: 'categoryId', select: 'name slug' },
        { path: 'authorId', select: 'username avatar role bio' }
      ]);

    if (!post) {
      return res.status(404).json({ message: '帖子不存在' });
    }

    if (post.status !== 'published' && req.user?.role !== 'admin' && req.user?.role !== 'moderator') {
      return res.status(404).json({ message: '帖子不存在' });
    }

    post.viewsCount += 1;
    await post.save();

    let isLiked = false;
    let isCollected = false;

    if (req.user) {
      isLiked = await Like.exists({
        userId: req.user._id,
        targetType: 'post',
        targetId: postId
      });

      isCollected = await Collect.exists({
        userId: req.user._id,
        postId
      });
    }

    res.status(200).json({
      post: {
        ...post.toObject(),
        isLiked: !!isLiked,
        isCollected: !!isCollected
      }
    });
  } catch (error) {
    console.error('获取帖子详情错误:', error);
    res.status(500).json({ message: '获取帖子详情失败' });
  }
};

const updatePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { title, content, categoryId, tags, coverImage, images } = req.body;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: '帖子不存在' });
    }

    if (post.authorId.toString() !== req.user._id.toString() && 
        req.user.role !== 'admin' && 
        req.user.role !== 'moderator') {
      return res.status(403).json({ message: '无权编辑此帖子' });
    }

    if (categoryId) {
      const category = await Category.findById(categoryId);
      if (!category || !category.isActive) {
        return res.status(400).json({ message: '版块不存在或已关闭' });
      }
    }

    const updateData = {};
    if (title) updateData.title = title;
    if (content) {
      updateData.content = content;
      updateData.htmlContent = marked.parse(content);
      updateData.summary = content.replace(/[#*`\[\]\(\)>\-]/g, '').substring(0, 200);
    }
    if (categoryId) updateData.categoryId = categoryId;
    if (tags !== undefined) updateData.tags = tags;
    if (coverImage !== undefined) updateData.coverImage = coverImage;
    if (images !== undefined) updateData.images = images;

    const updatedPost = await Post.findByIdAndUpdate(
      postId,
      updateData,
      { new: true }
    ).populate([
      { path: 'categoryId', select: 'name slug' },
      { path: 'authorId', select: 'username avatar role' }
    ]);

    res.status(200).json({
      message: '帖子更新成功',
      post: updatedPost
    });
  } catch (error) {
    console.error('更新帖子错误:', error);
    res.status(500).json({ message: '更新帖子失败' });
  }
};

const deletePost = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: '帖子不存在' });
    }

    if (post.authorId.toString() !== req.user._id.toString() && 
        req.user.role !== 'admin' && 
        req.user.role !== 'moderator') {
      return res.status(403).json({ message: '无权删除此帖子' });
    }

    post.status = 'deleted';
    await post.save();

    await User.findByIdAndUpdate(post.authorId, {
      $inc: { postsCount: -1 }
    });

    await Category.findByIdAndUpdate(post.categoryId, {
      $inc: { postsCount: -1 }
    });

    res.status(200).json({
      message: '帖子删除成功'
    });
  } catch (error) {
    console.error('删除帖子错误:', error);
    res.status(500).json({ message: '删除帖子失败' });
  }
};

const toggleTop = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: '帖子不存在' });
    }

    post.isTop = !post.isTop;
    await post.save();

    res.status(200).json({
      message: post.isTop ? '帖子已置顶' : '帖子已取消置顶',
      isTop: post.isTop
    });
  } catch (error) {
    console.error('置顶帖子错误:', error);
    res.status(500).json({ message: '操作失败' });
  }
};

const toggleFeatured = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: '帖子不存在' });
    }

    post.isFeatured = !post.isFeatured;
    await post.save();

    res.status(200).json({
      message: post.isFeatured ? '帖子已加精' : '帖子已取消加精',
      isFeatured: post.isFeatured
    });
  } catch (error) {
    console.error('加精帖子错误:', error);
    res.status(500).json({ message: '操作失败' });
  }
};

const likePost = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId);
    if (!post || post.status !== 'published') {
      return res.status(404).json({ message: '帖子不存在' });
    }

    const existingLike = await Like.findOne({
      userId: req.user._id,
      targetType: 'post',
      targetId: postId
    });

    if (existingLike) {
      await existingLike.deleteOne();
      await Post.findByIdAndUpdate(postId, { $inc: { likesCount: -1 } });
      
      res.status(200).json({
        message: '已取消点赞',
        liked: false,
        likesCount: post.likesCount - 1
      });
    } else {
      await Like.create({
        userId: req.user._id,
        targetType: 'post',
        targetId: postId
      });
      await Post.findByIdAndUpdate(postId, { $inc: { likesCount: 1 } });

      res.status(200).json({
        message: '点赞成功',
        liked: true,
        likesCount: post.likesCount + 1
      });
    }
  } catch (error) {
    console.error('点赞帖子错误:', error);
    res.status(500).json({ message: '操作失败' });
  }
};

const collectPost = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId);
    if (!post || post.status !== 'published') {
      return res.status(404).json({ message: '帖子不存在' });
    }

    const existingCollect = await Collect.findOne({
      userId: req.user._id,
      postId
    });

    if (existingCollect) {
      await existingCollect.deleteOne();
      await Post.findByIdAndUpdate(postId, { $inc: { collectsCount: -1 } });
      
      res.status(200).json({
        message: '已取消收藏',
        collected: false,
        collectsCount: post.collectsCount - 1
      });
    } else {
      await Collect.create({
        userId: req.user._id,
        postId
      });
      await Post.findByIdAndUpdate(postId, { $inc: { collectsCount: 1 } });

      res.status(200).json({
        message: '收藏成功',
        collected: true,
        collectsCount: post.collectsCount + 1
      });
    }
  } catch (error) {
    console.error('收藏帖子错误:', error);
    res.status(500).json({ message: '操作失败' });
  }
};

const searchPosts = async (req, res) => {
  try {
    const { keyword = '', page = 1, limit = 20, sort = 'relevance' } = req.query;

    if (!keyword || keyword.trim() === '') {
      return res.status(400).json({ message: '请输入搜索关键词' });
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const query = {
      status: 'published',
      $text: { $search: keyword }
    };

    let sortOption = { score: { $meta: 'textScore' }, createdAt: -1 };
    if (sort === 'new') {
      sortOption = { createdAt: -1 };
    } else if (sort === 'hot') {
      sortOption = { viewsCount: -1, createdAt: -1 };
    }

    const posts = await Post.find(query, { score: { $meta: 'textScore' } })
      .sort(sortOption)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate([
        { path: 'categoryId', select: 'name slug' },
        { path: 'authorId', select: 'username avatar' }
      ]);

    const total = await Post.countDocuments(query);

    res.status(200).json({
      posts,
      keyword,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('搜索帖子错误:', error);
    res.status(500).json({ message: '搜索失败' });
  }
};

module.exports = {
  createPost,
  getPosts,
  getPostById,
  updatePost,
  deletePost,
  toggleTop,
  toggleFeatured,
  likePost,
  collectPost,
  searchPosts
};
