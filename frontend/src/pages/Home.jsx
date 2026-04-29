import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { postApi } from '../services';
import PostCard from '../components/posts/PostCard';
import Loading from '../components/common/Loading';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import Select from '../components/common/Select';
import { TrendingUp, Clock, MessageSquare, Sparkles } from 'lucide-react';

const Home = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });

  const currentSort = searchParams.get('sort') || 'new';
  const currentPage = parseInt(searchParams.get('page')) || 1;

  const sortOptions = [
    { value: 'new', label: '最新' },
    { value: 'hot', label: '热门' },
    { value: 'comments', label: '最多评论' },
    { value: 'likes', label: '最多点赞' }
  ];

  const sortTabs = [
    { key: 'new', label: '最新', icon: Clock },
    { key: 'hot', label: '热门', icon: TrendingUp },
    { key: 'comments', label: '评论', icon: MessageSquare },
    { key: 'likes', label: '点赞', icon: Sparkles }
  ];

  useEffect(() => {
    const fetchPosts = async () => {
      setLoading(true);
      try {
        const params = {
          page: currentPage,
          limit: pagination.limit,
          sort: currentSort
        };

        const response = await postApi.getPosts(params);
        setPosts(response.data.posts);
        setPagination(response.data.pagination);
      } catch (error) {
        console.error('获取帖子失败:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
  }, [currentPage, currentSort, pagination.limit]);

  const handleSortChange = (sort) => {
    setSearchParams({ sort, page: 1 });
  };

  const handlePageChange = (page) => {
    setSearchParams({ sort: currentSort, page });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
        {sortTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentSort === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleSortChange(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-primary-500 text-white shadow-sm'
                  : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-500">排序:</span>
        <Select
          value={currentSort}
          onChange={(e) => handleSortChange(e.target.value)}
          options={sortOptions}
          className="w-32"
        />
      </div>
    </div>

    {loading ? (
      <Loading text="加载帖子中..." />
    ) : posts.length > 0 ? (
      <>
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post._id} post={post} />
          ))}
        </div>

        {pagination.pages > 1 && (
          <div className="mt-8">
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.pages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </>
    ) : (
      <EmptyState
        icon="posts"
        title="暂无帖子"
        description="快来发布第一篇帖子吧！"
      />
    )}
    </div>
  );
};

export default Home;
