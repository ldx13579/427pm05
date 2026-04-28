import { Link } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';
import Button from '../components/common/Button';

const NotFound = () => {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-9xl font-bold text-gray-200">404</h1>
        <h2 className="text-2xl font-bold text-gray-900 mt-4">页面不存在</h2>
        <p className="text-gray-500 mt-2 max-w-md mx-auto">
          抱歉，您访问的页面不存在或已被删除。请检查网址是否正确，或返回首页继续浏览。
        </p>
        <div className="flex items-center justify-center gap-3 mt-8">
          <Link to="/">
            <Button variant="primary">
              <Home className="w-4 h-4 mr-2" />
              返回首页
            </Button>
          </Link>
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            返回上页
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
