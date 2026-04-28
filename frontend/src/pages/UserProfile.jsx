import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { userApi } from '../services';
import PostCard from '../components/posts/PostCard';
import Avatar from '../components/common/Avatar';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Loading from '../components/common/Loading';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import { getRoleBadgeClass, getRoleName, formatDate } from '../utils';
import { User, Mail, MapPin, Calendar, MessageSquare, FileText, Settings } from 'lucide-react';

const UserProfile = () => {
  const { userId } = useParams();
  const { user: currentUser } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [activeTab, setActiveTab] = useState('posts');
  const [loading, setLoading] = useState(true);
  const [postsPagination, setPostsPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  });

  const currentPage = parseInt(searchParams.get('page')) || 1;
  const isOwnProfile = currentUser?.id === userId;

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        const [profileResponse, postsResponse] = await Promise.all([
          userApi.getProfile(userId),
          userApi.getUserPosts(userId, {
            page: currentPage,
            limit: postsPagination.limit
          })
        ]);

        setProfile(profileResponse.data.user);
        setPosts(postsResponse.data.posts);
        setPostsPagination(postsResponse.data.pagination);
      } catch (error) {
        console.error('获取用户资料失败:', error);
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      fetchProfile();
    }
  }, [userId, currentPage, postsPagination.limit]);

  const handlePageChange = (page) => {
    setSearchParams({ page });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return <Loading text="加载中..." />;
  }

  if (!profile) {
    return (
      <EmptyState
        icon="users"
        title="用户不存在"
        description="该用户可能已被删除或不存在"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="card overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-primary-500 to-primary-600" />
        
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 sm:-mt-8">
            <div className="relative">
              <Avatar
                src={profile.avatar}
                fallback={profile.username}
                size="xl"
                className="border-4 border-white shadow-lg"
              />
            </div>
            
            <div className="flex-1">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <h1 className="text-2xl font-bold text-gray-900">{profile.username}</h1>
                <Badge className={getRoleBadgeClass(profile.role)}>
                  {getRoleName(profile.role)}
                </Badge>
              </div>
              
              {profile.bio && (
                <p className="text-gray-600 mt-2">{profile.bio}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isOwnProfile && (
                <Link to="/settings">
                  <Button variant="outline" size="sm">
                    <Settings className="w-4 h-4 mr-2" />
                    编辑资料
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 mt-4 text-sm text-gray-500">
            {profile.location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                {profile.location}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              注册于 {formatDate(profile.createdAt, 'YYYY年MM月')}
            </span>
          </div>

          <div className="flex items-center gap-6 mt-4 pt-4 border-t border-gray-100">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{profile.postsCount}</p>
              <p className="text-sm text-gray-500">帖子</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{profile.commentsCount}</p>
              <p className="text-sm text-gray-500">评论</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{profile.followersCount}</p>
              <p className="text-sm text-gray-500">粉丝</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">{profile.followingCount}</p>
              <p className="text-sm text-gray-500">关注</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
            activeTab === 'posts'
              ? 'text-primary-600 border-primary-600'
              : 'text-gray-500 border-transparent hover:text-gray-700'
          }`}
        >
          <FileText className="w-4 h-4" />
          帖子 ({profile.postsCount})
        </button>
        <button
          onClick={() => setActiveTab('comments')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
            activeTab === 'comments'
              ? 'text-primary-600 border-primary-600'
              : 'text-gray-500 border-transparent hover:text-gray-700'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          评论 ({profile.commentsCount})
        </button>
      </div>

      {activeTab === 'posts' && (
        <>
          {posts.length > 0 ? (
            <>
              <div className="space-y-4">
                {posts.map((post) => (
                  <PostCard key={post._id} post={post} />
                ))}
              </div>

              {postsPagination.pages > 1 && (
                <div className="mt-8">
                  <Pagination
                    currentPage={postsPagination.page}
                    totalPages={postsPagination.pages}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon="posts"
              title="暂无帖子"
              description={isOwnProfile ? "快来发布你的第一篇帖子吧！" : "该用户暂无帖子"}
            />
          )}
        </>
      )}

      {activeTab === 'comments' && (
        <EmptyState
          icon="comments"
          title="评论功能开发中"
          description="评论列表功能即将上线，敬请期待"
        />
      )}
    </div>
  );
};

export default UserProfile;
