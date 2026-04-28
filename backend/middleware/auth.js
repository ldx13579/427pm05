const jwt = require('jsonwebtoken');
const { User } = require('../models');
const TokenBlacklist = require('../models/TokenBlacklist');
const { BAN_ACTIONS } = require('../utils/permissions');

const authenticate = async (req, res, next) => {
  try {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return res.status(401).json({ message: '未登录，请先登录' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'token已过期' });
      }
      return res.status(401).json({ message: '无效的token' });
    }

    const isBlacklisted = await TokenBlacklist.isBlacklisted(token, decoded);
    if (isBlacklisted) {
      return res.status(401).json({ 
        message: 'token已被吊销，请重新登录',
        code: 'TOKEN_REVOKED'
      });
    }

    const allTokensRevoked = await TokenBlacklist.isAllTokensRevoked(decoded.id);
    if (allTokensRevoked) {
      return res.status(401).json({ 
        message: '账户状态异常，请重新登录',
        code: 'ALL_TOKENS_REVOKED'
      });
    }

    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ message: '用户不存在' });
    }

    if (BAN_ACTIONS.isBanExpired(user)) {
      const updateData = BAN_ACTIONS.liftBan(user);
      await User.findByIdAndUpdate(user._id, updateData);
      user.status = 'active';
      user.banType = 'none';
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

    req.token = token;
    req.tokenDecoded = decoded;
    req.user = user;
    next();
  } catch (error) {
    console.error('认证错误:', error);
    res.status(500).json({ message: '认证失败' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: '权限不足，无法执行此操作' 
      });
    }
    next();
  };
};

const optionalAuth = async (req, res, next) => {
  try {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return next();
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      return next();
    }

    const isBlacklisted = await TokenBlacklist.isBlacklisted(token, decoded);
    if (isBlacklisted) {
      return next();
    }

    const allTokensRevoked = await TokenBlacklist.isAllTokensRevoked(decoded.id);
    if (allTokensRevoked) {
      return next();
    }

    const user = await User.findById(decoded.id).select('-password');

    if (user && user.status === 'active') {
      req.token = token;
      req.tokenDecoded = decoded;
      req.user = user;
    }

    next();
  } catch (error) {
    next();
  }
};

const revokeToken = async (token, decoded, reason, options = {}) => {
  try {
    await TokenBlacklist.blacklistToken(token, decoded, reason, options);
    return true;
  } catch (error) {
    console.error('吊销token错误:', error);
    return false;
  }
};

const revokeAllUserTokens = async (userId, reason, options = {}) => {
  try {
    await TokenBlacklist.revokeAllUserTokens(userId, reason, options);
    return true;
  } catch (error) {
    console.error('吊销用户所有token错误:', error);
    return false;
  }
};

module.exports = {
  authenticate,
  authorize,
  optionalAuth,
  revokeToken,
  revokeAllUserTokens
};

