import { Link } from 'react-router-dom';
import { MessageSquare, Github, Twitter } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-gray-900">论坛</span>
            </Link>
            <p className="text-sm text-gray-500 max-w-md">
              一个现代化的多功能论坛管理系统，支持用户交流、帖子管理、数据统计等功能。
            </p>
            <div className="flex items-center gap-4 mt-4">
              <a href="#" className="text-gray-400 hover:text-gray-600 transition-colors">
                <Github className="w-5 h-5" />
              </a>
              <a href="#" className="text-gray-400 hover:text-gray-600 transition-colors">
                <Twitter className="w-5 h-5" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-gray-900 mb-4">快速链接</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
                  首页
                </Link>
              </li>
              <li>
                <Link to="/create" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
                  发布帖子
                </Link>
              </li>
              <li>
                <Link to="/search" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
                  搜索
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-gray-900 mb-4">支持</h4>
            <ul className="space-y-2">
              <li>
                <a href="#" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
                  帮助中心
                </a>
              </li>
              <li>
                <a href="#" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
                  社区规范
                </a>
              </li>
              <li>
                <a href="#" className="text-sm text-gray-500 hover:text-gray-700 transition-colors">
                  联系我们
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-100 mt-8 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-gray-400">
            © 2024 论坛管理系统. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <a href="#" className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
              隐私政策
            </a>
            <a href="#" className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
              服务条款
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
