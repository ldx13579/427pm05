const jwt = require('jsonwebtoken');
const { User } = require('../models');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const register = async (req, res) => {
  try {
    const { username, email, phone, password } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email }, { username }, { phone: phone && { $ne: null } }]
    });

    if (existingUser) {
      if (existingUser.email === email) {
        return res.status(400).json({ message: '该邮箱已被注册' });
      }
      if (existingUser.username === username) {
        return res.status(400).json({ message: '该用户名已被使用' });
      }
      if (phone && existingUser.phone === phone) {
        return res.status(400).json({ message: '该手机号已被绑定' });
      }
    }

    const user = await User.create({
      username,
      email,
      phone: phone || undefined,
      password
    });

    user.password = undefined;

    const token = generateToken(user);

    res.status(201).json({
      message: '注册成功',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        bio: user.bio,
        location: user.location
      }
    });
  } catch (error) {
    console.error('注册错误:', error);
    if (error.name === 'MongoServerError' && error.code === 11000) {
      return res.status(400).json({ message: '用户名或邮箱已存在' });
    }
    res.status(500).json({ message: '注册失败，请稍后重试' });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ message: '邮箱或密码错误' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: '邮箱或密码错误' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ message: '账户已被禁用，请联系管理员' });
    }

    user.lastLoginAt = Date.now();
    await user.save();

    user.password = undefined;
    const token = generateToken(user);

    res.status(200).json({
      message: '登录成功',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        bio: user.bio,
        location: user.location,
        postsCount: user.postsCount,
        commentsCount: user.commentsCount
      }
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ message: '登录失败，请稍后重试' });
  }
};

const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: '用户不存在' });
    }

    res.status(200).json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        phone: user.phone,
        avatar: user.avatar,
        role: user.role,
        bio: user.bio,
        location: user.location,
        postsCount: user.postsCount,
        commentsCount: user.commentsCount,
        followersCount: user.followersCount,
        followingCount: user.followingCount,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({ message: '获取用户信息失败' });
  }
};

const logout = async (req, res) => {
  try {
    res.status(200).json({
      message: '登出成功'
    });
  } catch (error) {
    console.error('登出错误:', error);
    res.status(500).json({ message: '登出失败' });
  }
};

const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: '两次输入的新密码不一致' });
    }

    const user = await User.findById(req.user._id).select('+password');

    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch) {
      return res.status(400).json({ message: '原密码错误' });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({ message: '密码修改成功' });
  } catch (error) {
    console.error('修改密码错误:', error);
    res.status(500).json({ message: '修改密码失败' });
  }
};

module.exports = {
  register,
  login,
  getCurrentUser,
  logout,
  changePassword
};
