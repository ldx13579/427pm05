const { User, Post, Comment } = require('../models');

const getUserProfile = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId).select('-password -email -phone');

    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    res.status(200).json({
      user: {
        id: user._id,
        username: user.username,
        avatar: user.avatar,
        bio: user.bio,
        role: user.role,
        location: user.location,
        postsCount: user.postsCount,
        commentsCount: user.commentsCount,
        followersCount: user.followersCount,
        followingCount: user.followingCount,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('获取用户资料错误:', error);
    res.status(500).json({ message: '获取用户资料失败' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { username, bio, avatar, location } = req.body;

    const existingUser = await User.findOne({
      username,
      _id: { $ne: req.user._id }
    });

    if (existingUser) {
      return res.status(400).json({ message: '该用户名已被使用' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        ...(username && { username }),
        ...(bio !== undefined && { bio }),
        ...(avatar !== undefined && { avatar }),
        ...(location !== undefined && { location })
      },
      { new: true, runValidators: true }
    ).select('-password');

    res.status(200).json({
      message: '资料更新成功',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        bio: user.bio,
        location: user.location,
        role: user.role
      }
    });
  } catch (error) {
    console.error('更新用户资料错误:', error);
    if (error.name === 'MongoServerError' && error.code === 11000) {
      return res.status(400).json({ message: '用户名已存在' });
    }
    res.status(500).json({ message: '更新资料失败' });
  }
};

const getUserPosts = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 },
      populate: [
        { path: 'categoryId', select: 'name slug' },
        { path: 'authorId', select: 'username avatar' }
      ],
      lean: true
    };

    const query = {
      authorId: userId,
      status: 'published'
    };

    const posts = await Post.find(query)
      .sort(options.sort)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate(options.populate);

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
    console.error('获取用户帖子错误:', error);
    res.status(500).json({ message: '获取用户帖子失败' });
  }
};

const getUserComments = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const query = {
      authorId: userId,
      status: 'published'
    };

    const comments = await Comment.find(query)
      .sort(options.sort)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate({
        path: 'postId',
        select: 'title _id',
        populate: { path: 'categoryId', select: 'name slug' }
      })
      .populate('authorId', 'username avatar');

    const total = await Comment.countDocuments(query);

    res.status(200).json({
      comments,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取用户评论错误:', error);
    res.status(500).json({ message: '获取用户评论失败' });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, keyword = '', role = '', status = '' } = req.query;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const query = {};
    
    if (keyword) {
      query.$or = [
        { username: { $regex: keyword, $options: 'i' } },
        { email: { $regex: keyword, $options: 'i' } }
      ];
    }
    
    if (role && ['user', 'moderator', 'admin'].includes(role)) {
      query.role = role;
    }
    
    if (status && ['active', 'banned', 'pending'].includes(status)) {
      query.status = status;
    }

    const users = await User.find(query)
      .sort(options.sort)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .select('-password');

    const total = await User.countDocuments(query);

    res.status(200).json({
      users,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取用户列表错误:', error);
    res.status(500).json({ message: '获取用户列表失败' });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!['user', 'moderator', 'admin'].includes(role)) {
      return res.status(400).json({ message: '无效的角色类型' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    user.role = role;
    await user.save();

    res.status(200).json({
      message: '用户角色更新成功',
      user: {
        id: user._id,
        username: user.username,
        role: user.role
      }
    });
  } catch (error) {
    console.error('更新用户角色错误:', error);
    res.status(500).json({ message: '更新用户角色失败' });
  }
};

const banUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    if (user.role === 'admin' && req.user.role !== 'admin') {
      return res.status(403).json({ message: '无法封禁管理员账户' });
    }

    user.status = user.status === 'active' ? 'banned' : 'active';
    await user.save();

    res.status(200).json({
      message: user.status === 'active' ? '用户已解封' : '用户已封禁',
      user: {
        id: user._id,
        username: user.username,
        status: user.status
      }
    });
  } catch (error) {
    console.error('封禁用户错误:', error);
    res.status(500).json({ message: '操作失败' });
  }
};

module.exports = {
  getUserProfile,
  updateProfile,
  getUserPosts,
  getUserComments,
  getAllUsers,
  updateUserRole,
  banUser
};
