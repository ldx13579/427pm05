import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { postApi } from '../../services';
import PostCard from '../../components/posts/PostCard';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import Loading from '../../components/common/Loading';
import Pagination from '../../components/common/Pagination';
import Alert from '../../components/common/Alert';
import { Search, Pin, Award, Trash2, Eye, Edit } from 'lucide-react';

const AdminPosts = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [sortBy, setSortBy] = useState('new');
  const [actionLoading, setActionLoading] = useState(null);
  const [alert, setAlert] = useState(null);

  const sortOptions = [
    { value: 'new', label: '最新' },
    { value: 'hot', label: '热门' },
    { value: 'comments', label: '最多评论' },
    { value: 'likes', label: '最多点赞' }
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchDebounced(searchKeyword);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  useEffect(() => {
    const fetchPosts = async () => {
      setLoading(true);
      try {
        const params = {
          page: pagination.page,
          limit: pagination.limit,
          sort: sortBy
        };

        let response;
        if (searchDebounced) {
          response = await postApi.search({
            q: searchDebounced,
            ...params
          });
        } else {
          response = await postApi.getPosts(params);
        }

        setPosts(response.data.posts);
        setPagination(response.data.pagination);
      } catch (error) {
        console.error('获取帖子列表失败:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
  }, [pagination.page, pagination.limit, sortBy, searchDebounced]);

  const handleToggleTop = async (postId, isTop) => {
    setActionLoading({ type: 'top', postId });
    try {
      await postApi.toggleTop(postId);
      setPosts(prev => prev.map(p =>
        p._id === postId ? { ...p, isTop: !p.isTop } : p
      ));
      setAlert({
        type: 'success',
        message: isTop ? '已取消置顶' : '已置顶'
      });
    } catch (error) {
      console.error('操作失败:', error);
      setAlert({ type: 'error', message: '操作失败' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleFeatured = async (postId, isFeatured) => {
    setActionLoading({ type: 'featured', postId });
    try {
      await postApi.toggleFeatured(postId);
      setPosts(prev => prev.map(p =>
        p._id === postId ? { ...p, isFeatured: !p.isFeatured } : p
      ));
      setAlert({
        type: 'success',
        message: isFeatured ? '已取消加精' : '已加精'
      });
    } catch (error) {
      console.error('操作失败:', error);
      setAlert({ type: 'error', message: '操作失败' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (postId) => {
    if (!confirm('确定要删除这篇帖子吗？')) return;

    setActionLoading({ type: 'delete', postId });
    try {
      await postApi.delete(postId);
      setPosts(prev => prev.filter(p => p._id !== postId));
      setAlert({ type: 'success', message: '帖子已删除' });
    } catch (error) {
      console.error('删除失败:', error);
      setAlert({ type: 'error', message: '删除失败' });
    } finally {
      setActionLoading(null);
    }
  };

  const handlePageChange = (page) => {
    setPagination(prev => ({ ...prev, page }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">帖子管理</h1>
          <p className="text-gray-500 mt-1">管理论坛的所有帖子</p>
        </div>
        <Link to="/create">
          <Button variant="primary">
            发布新帖
          </Button>
        </Link>
      </div>

      {alert && (
        <Alert
          type={alert.type}
          message={alert.message}
          onClose={() => setAlert(null)}
        />
      )}

      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="搜索帖子标题、内容或标签..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>
          <Select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            options={sortOptions}
            className="w-40"
          />
        </div>
      </div>

      {loading ? (
        <div className="card p-8">
          <Loading text="加载帖子列表..." />
        </div>
      ) : posts.length > 0 ? (
        <>
          <div className="space-y-4">
            {posts.map((post) => (
              <div key={post._id} className="card p-4">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <PostCard post={post} />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggleTop(post._id, post.isTop)}
                      isLoading={actionLoading?.type === 'top' && actionLoading?.postId === post._id}
                    >
                      <Pin className={`w-4 h-4 ${post.isTop ? 'fill-current text-primary-500' : ''}`} />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggleFeatured(post._id, post.isFeatured)}
                      isLoading={actionLoading?.type === 'featured' && actionLoading?.postId === post._id}
                    >
                      <Award className={`w-4 h-4 ${post.isFeatured ? 'fill-current text-green-500' : ''}`} />
                    </Button>
                    <Link to={`/edit/${post._id}`}>
                      <Button variant="outline" size="sm">
                        <Edit className="w-4 h-4" />
                      </Button>
                    </Link>
                    <Link to={`/post/${post._id}`}>
                      <Button variant="outline" size="sm">
                        <Eye className="w-4 h-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDelete(post._id)}
                      isLoading={actionLoading?.type === 'delete' && actionLoading?.postId === post._id}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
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
        <div className="card p-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">暂无帖子</h3>
            <p className="text-gray-500">没有找到符合条件的帖子</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPosts;
