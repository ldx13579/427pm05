import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { categoryApi } from '../../services';
import {
  Home,
  TrendingUp,
  Clock,
  MessageSquare,
  Heart,
  Tag
} from 'lucide-react';
import Badge from '../common/Badge';
import Loading from '../common/Loading';

const Sidebar = () => {
  const location = useLocation();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await categoryApi.getAll();
        setCategories(response.data.categories);
      } catch (error) {
        console.error('获取分类失败:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  const quickLinks = [
    { path: '/', icon: Home, label: '全部帖子', params: {} },
    { path: '/?sort=hot', icon: TrendingUp, label: '热门帖子', params: { sort: 'hot' } },
    { path: '/?sort=new', icon: Clock, label: '最新发帖', params: { sort: 'new' } },
  ];

  const getCategoryColor = (color) => {
    return color || '#3b82f6';
  };

  if (loading) {
    return (
      <aside className="hidden lg:block w-64 flex-shrink-0">
        <div className="sticky top-20">
          <Loading text="加载中..." />
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden lg:block w-64 flex-shrink-0">
      <div className="sticky top-20 space-y-6">
        <div className="card p-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">快捷导航</h3>
          <nav className="space-y-1">
            {quickLinks.map((link) => {
              const isActive = location.pathname === link.path ||
                (link.path === '/' && location.search === '');

              return (
                <Link
                  key={link.label}
                  to={link.path}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-600'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <link.icon className="w-4 h-4" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="card p-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">版块分类</h3>
          <nav className="space-y-1">
            {categories.map((category) => (
              <Link
                key={category._id}
                to={`/category/${category.slug}`}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname === `/category/${category.slug}`
                    ? 'bg-primary-50 text-primary-600'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <Tag
                  className="w-4 h-4 flex-shrink-0"
                  style={{ color: getCategoryColor(category.color) }}
                />
                <span className="flex-1 truncate">{category.name}</span>
                {category.postsCount > 0 && (
                  <Badge variant="default" className="text-xs">
                    {category.postsCount}
                  </Badge>
                )}
              </Link>
            ))}
          </nav>
        </div>

        <div className="card p-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">热门标签</h3>
          <div className="flex flex-wrap gap-2">
            {['React', 'JavaScript', 'TypeScript', 'Node.js', 'Vue', 'Python', 'Java', 'Go'].map((tag) => (
              <Link
                key={tag}
                to={`/search?q=${encodeURIComponent(tag)}`}
                className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium hover:bg-primary-50 hover:text-primary-600 transition-colors"
              >
                {tag}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
