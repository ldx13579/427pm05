const { DailyStat, User, Post, Comment, Category, Like } = require('../models');
const cron = require('node-cron');

const generateDailyStats = async () => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const newUsers = await User.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow }
    });

    const activeUsers = await User.countDocuments({
      lastLoginAt: { $gte: today, $lt: tomorrow }
    });

    const newPosts = await Post.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow },
      status: 'published'
    });

    const newComments = await Comment.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow },
      status: 'published'
    });

    const userLocations = await User.aggregate([
      {
        $match: {
          location: { $ne: '', $exists: true }
        }
      },
      {
        $group: {
          _id: '$location',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: 20
      }
    ]);

    const locationMap = new Map();
    userLocations.forEach(loc => {
      locationMap.set(loc._id, loc.count);
    });

    const hotTopics = await Post.aggregate([
      {
        $match: {
          createdAt: { $gte: today, $lt: tomorrow },
          status: 'published',
          tags: { $ne: [] }
        }
      },
      {
        $unwind: '$tags'
      },
      {
        $group: {
          _id: '$tags',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: 10
      }
    ]);

    const hotTopicsArray = hotTopics.map(topic => ({
      topic: topic._id,
      count: topic.count
    }));

    await DailyStat.findOneAndUpdate(
      { date: today },
      {
        $set: {
          date: today,
          newUsers,
          activeUsers,
          newPosts,
          newComments,
          userLocations: locationMap,
          hotTopics: hotTopicsArray
        }
      },
      { upsert: true }
    );

    console.log('✅ 每日统计已生成');
  } catch (error) {
    console.error('❌ 生成每日统计失败:', error);
  }
};

cron.schedule('0 0 * * *', generateDailyStats);

const getDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ status: 'active' });
    const totalPosts = await Post.countDocuments({ status: 'published' });
    const totalComments = await Comment.countDocuments({ status: 'published' });
    const totalCategories = await Category.countDocuments({ isActive: true });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayNewUsers = await User.countDocuments({
      createdAt: { $gte: today },
      status: 'active'
    });

    const todayNewPosts = await Post.countDocuments({
      createdAt: { $gte: today },
      status: 'published'
    });

    const todayNewComments = await Comment.countDocuments({
      createdAt: { $gte: today },
      status: 'published'
    });

    const recentUsers = await User.find({ status: 'active' })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('username avatar createdAt role');

    const recentPosts = await Post.find({ status: 'published' })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate([
        { path: 'authorId', select: 'username avatar' },
        { path: 'categoryId', select: 'name slug' }
      ]);

    res.status(200).json({
      overview: {
        totalUsers,
        totalPosts,
        totalComments,
        totalCategories
      },
      today: {
        newUsers: todayNewUsers,
        newPosts: todayNewPosts,
        newComments: todayNewComments
      },
      recentUsers,
      recentPosts
    });
  } catch (error) {
    console.error('获取仪表盘统计错误:', error);
    res.status(500).json({ message: '获取统计数据失败' });
  }
};

const getDailyTrends = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const limitDays = Math.min(parseInt(days) || 30, 90);

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - limitDays);
    startDate.setHours(0, 0, 0, 0);

    const stats = await DailyStat.find({
      date: { $gte: startDate }
    })
      .sort({ date: 1 })
      .select('date newUsers activeUsers newPosts newComments');

    const formattedStats = stats.map(stat => ({
      date: stat.date.toISOString().split('T')[0],
      newUsers: stat.newUsers,
      activeUsers: stat.activeUsers,
      newPosts: stat.newPosts,
      newComments: stat.newComments
    }));

    res.status(200).json({
      trends: formattedStats
    });
  } catch (error) {
    console.error('获取每日趋势错误:', error);
    res.status(500).json({ message: '获取趋势数据失败' });
  }
};

const getHotTopics = async (req, res) => {
  try {
    const { days = 7, limit = 20 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const hotTopics = await Post.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate },
          status: 'published',
          tags: { $ne: [] }
        }
      },
      {
        $unwind: '$tags'
      },
      {
        $group: {
          _id: '$tags',
          count: { $sum: 1 },
          posts: { $push: '$$ROOT' }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: parseInt(limit) || 20
      }
    ]);

    const result = hotTopics.map(topic => ({
      topic: topic._id,
      count: topic.count,
      samplePosts: topic.posts.slice(0, 3).map(post => ({
        id: post._id,
        title: post.title,
        viewsCount: post.viewsCount,
        commentsCount: post.commentsCount
      }))
    }));

    res.status(200).json({
      hotTopics: result
    });
  } catch (error) {
    console.error('获取热门话题错误:', error);
    res.status(500).json({ message: '获取热门话题失败' });
  }
};

const getUserLocations = async (req, res) => {
  try {
    const userLocations = await User.aggregate([
      {
        $match: {
          status: 'active',
          location: { $ne: '', $exists: true }
        }
      },
      {
        $group: {
          _id: '$location',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: 50
      }
    ]);

    const result = userLocations.map(loc => ({
      location: loc._id,
      count: loc.count
    }));

    res.status(200).json({
      locations: result
    });
  } catch (error) {
    console.error('获取用户地域分布错误:', error);
    res.status(500).json({ message: '获取用户地域分布失败' });
  }
};

const getMostActiveUsers = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const activeUsers = await User.aggregate([
      {
        $match: { status: 'active' }
      },
      {
        $lookup: {
          from: 'posts',
          localField: '_id',
          foreignField: 'authorId',
          as: 'userPosts'
        }
      },
      {
        $lookup: {
          from: 'comments',
          localField: '_id',
          foreignField: 'authorId',
          as: 'userComments'
        }
      },
      {
        $project: {
          username: 1,
          avatar: 1,
          role: 1,
          postsCount: { $size: '$userPosts' },
          commentsCount: { $size: '$userComments' },
          totalActivity: {
            $add: [{ $size: '$userPosts' }, { $size: '$userComments' }]
          }
        }
      },
      {
        $sort: { totalActivity: -1 }
      },
      {
        $limit: parseInt(limit) || 10
      }
    ]);

    res.status(200).json({
      activeUsers
    });
  } catch (error) {
    console.error('获取活跃用户错误:', error);
    res.status(500).json({ message: '获取活跃用户失败' });
  }
};

const getCategoryDistribution = async (req, res) => {
  try {
    const categoryStats = await Category.aggregate([
      {
        $match: { isActive: true }
      },
      {
        $lookup: {
          from: 'posts',
          localField: '_id',
          foreignField: 'categoryId',
          as: 'posts'
        }
      },
      {
        $project: {
          name: 1,
          slug: 1,
          color: 1,
          postsCount: { $size: '$posts' }
        }
      },
      {
        $sort: { postsCount: -1 }
      }
    ]);

    res.status(200).json({
      categories: categoryStats
    });
  } catch (error) {
    console.error('获取分类分布错误:', error);
    res.status(500).json({ message: '获取分类分布失败' });
  }
};

module.exports = {
  getDashboardStats,
  getDailyTrends,
  getHotTopics,
  getUserLocations,
  getMostActiveUsers,
  getCategoryDistribution,
  generateDailyStats
};
