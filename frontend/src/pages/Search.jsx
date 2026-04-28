import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { postApi } from '../services';
import PostCard from '../components/posts/PostCard';
import Loading from '../components/common/Loading';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import Select from '../components/common/Select';
import { Search as SearchIcon } from 'lucide-react';

const Search = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });

  const query = searchParams.get('q') || '';
  const currentPage = parseInt(searchParams.get('page')) || 1;
  const currentSort = searchParams.get('sort') || 'relevance';

  const sortOptions = [
    { value: 'relevance', label: '相关度' },
    { value: 'new', label: '最新' },
    { value: 'hot', label: '热门' }
  ];

  useEffect(() => {
    if (!query) {
      setPosts([]);
      setSearched(false);
      return;
    }

    const searchPosts = async () => {
      setLoading(true);
      setSearched(true);
      try {
        const response = await postApi.search({
          q: query,
          page: currentPage,
          limit: pagination.limit,
          sort: currentSort
        });

        setPosts(response.data.posts);
        setPagination(response.data.pagination);
      } catch (error) {
        console.error('搜索失败:', error);
      } finally {
        setLoading(false);
      }
    };

    searchPosts();
  }, [query, currentPage, currentSort, pagination.limit]);

  const handleSortChange = (sort) => {
    setSearchParams({ q: query, page: 1, sort });
  };

  const handlePageChange = (page) => {
    setSearchParams({ q: query, page, sort: currentSort });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h1 className="text-xl font-semibold text-gray-900 mb-4">搜索帖子</h1>
        
        <form
          onSubmit={(e) => {
            e.preventDefault();
          }}
          className="flex gap-3"
        >
          <div className="flex-1 relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                if (e.target.value) {
                  setSearchParams({ q: e.target.value, page: 1, sort: currentSort });
                } else {
                  setSearchParams({});
                }
              }}
              placeholder="搜索帖子标题、内容或标签..."
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        </form>

        {searched && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-gray-500">
              搜索 "<span className="font-medium text-gray-900">{query}</span>" 共找到{' '}
              <span className="font-medium text-gray-900">{pagination.total}</span> 条结果
            </p>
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
        )}
      </div>

      {!searched ? (
        <EmptyState
          icon="search"
          title="输入关键词搜索"
          description="搜索帖子的标题、内容或标签"
        />
      ) : loading ? (
        <Loading text="搜索中..." />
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
          icon="search"
          title="未找到相关帖子"
          description="试试其他关键词，或浏览其他版块"
        />
      )}
    </div>
  );
};

export default Search;
