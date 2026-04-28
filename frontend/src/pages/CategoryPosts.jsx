import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { postApi, categoryApi } from '../services';
import PostCard from '../components/posts/PostCard';
import Loading from '../components/common/Loading';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import Select from '../components/common/Select';
import { Tag } from 'lucide-react';

const CategoryPosts = () => {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  
  const [category, setCategory] = useState(null);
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

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [categoryResponse] = await Promise.all([
          categoryApi.getBySlug(slug)
        ]);

        setCategory(categoryResponse.data.category);

        const postsResponse = await postApi.getPosts({
          categoryId: categoryResponse.data.category._id,
          page: currentPage,
          limit: pagination.limit,
          sort: currentSort
        });

        setPosts(postsResponse.data.posts);
        setPagination(postsResponse.data.pagination);
      } catch (error) {
        console.error('获取数据失败:', error);
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchData();
    }
  }, [slug, currentPage, currentSort, pagination.limit]);

  const handleSortChange = (sort) => {
    setSearchParams({ sort, page: 1 });
  };

  const handlePageChange = (page) => {
    setSearchParams({ sort: currentSort, page });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return <Loading text="加载中..." />;
  }

  return (
    <div className="space-y-6">
      {category && (
        <div className="card p-6">
          <div className="flex items-center gap-4">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: category.color + '20' }}
            >
              <Tag className="w-6 h-6" style={{ color: category.color }} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{category.name}</h1>
              {category.description && (
                <p className="text-sm text-gray-500 mt-1">{category.description}</p>
              )}
              <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                <span>{category.postsCount} 个帖子</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">帖子列表</h2>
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

      {posts.length > 0 ? (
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
          title="该版块暂无帖子"
          description="快来发布第一篇帖子吧！"
        />
      )}
    </div>
  );
};

export default CategoryPosts;
