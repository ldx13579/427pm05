import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { statApi } from '../../services';
import Loading from '../../components/common/Loading';
import {
  Users,
  FileText,
  MessageSquare,
  TrendingUp,
  TrendingDown,
  Tag,
  ChevronRight
} from 'lucide-react';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await statApi.getDashboard();
        setStats(response.data);
      } catch (error) {
        console.error('获取统计数据失败:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (loading) {
    return <Loading text="加载中..." />;
  }

  const statCards = [
    {
      title: '总用户数',
      value: stats?.overview?.totalUsers || 0,
      today: stats?.today?.newUsers || 0,
      icon: Users,
      color: 'bg-blue-500',
      link: '/admin/users'
    },
    {
      title: '总帖子数',
      value: stats?.overview?.totalPosts || 0,
      today: stats?.today?.newPosts || 0,
      icon: FileText,
      color: 'bg-green-500',
      link: '/admin/posts'
    },
    {
      title: '总评论数',
      value: stats?.overview?.totalComments || 0,
      today: stats?.today?.newComments || 0,
      icon: MessageSquare,
      color: 'bg-yellow-500',
      link: '/admin/posts'
    },
    {
      title: '版块数量',
      value: stats?.overview?.totalCategories || 0,
      today: 0,
      icon: Tag,
      color: 'bg-purple-500',
      link: '/admin/categories'
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">管理后台</h1>
        <p className="text-gray-500 mt-1">欢迎回来，这是今天的论坛概览</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          const isPositive = card.today >= 0;
          return (
            <Link
              key={index}
              to={card.link}
              className="card p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-gray-500">{card.title}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{card.value.toLocaleString()}</p>
                  {card.today !== undefined && (
                    <div className={`flex items-center gap-1 mt-2 text-sm ${
                      isPositive ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {isPositive ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : (
                        <TrendingDown className="w-4 h-4" />
                      )}
                      <span>今日 +{card.today}</span>
                    </div>
                  )}
                </div>
                <div className={`${card.color} p-3 rounded-xl`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">最新注册用户</h2>
            <Link
              to="/admin/users"
              className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              查看全部 <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="space-y-4">
            {stats?.recentUsers?.map((user) => (
              <div key={user._id} className="flex items-center gap-3">
                <img
                  src={user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.username)}&background=random`}
                  alt={user.username}
                  className="w-10 h-10 rounded-full"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{user.username}</p>
                  <p className="text-sm text-gray-500 truncate">{user.email}</p>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(user.createdAt).toLocaleDateString('zh-CN')}
                </span>
              </div>
            ))}
            {(!stats?.recentUsers || stats.recentUsers.length === 0) && (
              <p className="text-center text-gray-500 py-4">暂无用户</p>
            )}
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">最新帖子</h2>
            <Link
              to="/admin/posts"
              className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              查看全部 <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="space-y-4">
            {stats?.recentPosts?.map((post) => (
              <div key={post._id} className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/post/${post._id}`}
                    className="font-medium text-gray-900 hover:text-primary-600 truncate block"
                  >
                    {post.title}
                  </Link>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-sm text-gray-500">{post.authorId?.username}</span>
                    <span className="text-xs text-gray-400">
                      {new Date(post.createdAt).toLocaleDateString('zh-CN')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <span>{post.viewsCount} 浏览</span>
                  <span>{post.commentsCount} 评论</span>
                </div>
              </div>
            ))}
            {(!stats?.recentPosts || stats.recentPosts.length === 0) && (
              <p className="text-center text-gray-500 py-4">暂无帖子</p>
            )}
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">快速入口</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            to="/create"
            className="flex flex-col items-center justify-center p-6 rounded-xl bg-primary-50 hover:bg-primary-100 transition-colors"
          >
            <FileText className="w-8 h-8 text-primary-600 mb-2" />
            <span className="text-sm font-medium text-primary-700">发布帖子</span>
          </Link>
          <Link
            to="/admin/users"
            className="flex flex-col items-center justify-center p-6 rounded-xl bg-green-50 hover:bg-green-100 transition-colors"
          >
            <Users className="w-8 h-8 text-green-600 mb-2" />
            <span className="text-sm font-medium text-green-700">用户管理</span>
          </Link>
          <Link
            to="/admin/posts"
            className="flex flex-col items-center justify-center p-6 rounded-xl bg-yellow-50 hover:bg-yellow-100 transition-colors"
          >
            <MessageSquare className="w-8 h-8 text-yellow-600 mb-2" />
            <span className="text-sm font-medium text-yellow-700">帖子管理</span>
          </Link>
          <Link
            to="/admin/stats"
            className="flex flex-col items-center justify-center p-6 rounded-xl bg-purple-50 hover:bg-purple-100 transition-colors"
          >
            <TrendingUp className="w-8 h-8 text-purple-600 mb-2" />
            <span className="text-sm font-medium text-purple-700">数据统计</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
