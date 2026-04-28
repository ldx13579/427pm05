import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { postApi, commentApi } from '../services';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Heart,
  MessageSquare,
  Eye,
  Pin,
  Award,
  Share2,
  Bookmark,
  MoreHorizontal,
  Trash2,
  Edit,
  ArrowUp,
  Clock,
  MessageCircle,
  CornerUpRight
} from 'lucide-react';
import Avatar from '../components/common/Avatar';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Textarea from '../components/common/Textarea';
import Loading from '../components/common/Loading';
import Pagination from '../components/common/Pagination';
import { formatDate, formatRelativeTime, getRoleBadgeClass, getRoleName } from '../utils';

const PostDetail = () => {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [commentPage, setCommentPage] = useState(1);
  const [commentTotalPages, setCommentTotalPages] = useState(1);
  const [totalComments, setTotalComments] = useState(0);

  const [repliesMap, setRepliesMap] = useState({});
  const [loadingReplies, setLoadingReplies] = useState({});

  const isAuthor = user && post && user.id === post.authorId?._id;
  const isModerator = user && (user.role === 'admin' || user.role === 'moderator');
  const canManage = isAuthor || isModerator;

  useEffect(() => {
    const fetchPost = async () => {
      setLoading(true);
      try {
        const response = await postApi.getPostById(postId);
        setPost(response.data.post);
      } catch (error) {
        console.error('获取帖子失败:', error);
        if (error.response?.status === 404) {
          navigate('/404');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchPost();
  }, [postId, navigate]);

  useEffect(() => {
    const fetchComments = async () => {
      setCommentsLoading(true);
      try {
        const response = await commentApi.getPostComments(postId, {
          page: commentPage,
          limit: 20,
          sort: 'new'
        });
        setComments(response.data.comments);
        setTotalComments(response.data.totalComments);
        setCommentTotalPages(response.data.pagination?.pages || 1);
      } catch (error) {
        console.error('获取评论失败:', error);
      } finally {
        setCommentsLoading(false);
      }
    };

    if (postId) {
      fetchComments();
    }
  }, [postId, commentPage]);

  const fetchReplies = useCallback(async (commentId) => {
    if (repliesMap[commentId]?.length > 0) {
      return;
    }

    setLoadingReplies(prev => ({ ...prev, [commentId]: true }));
    try {
      const response = await commentApi.getReplies(commentId, { limit: 20 });
      setRepliesMap(prev => ({
        ...prev,
        [commentId]: response.data.replies
      }));
    } catch (error) {
      console.error('获取回复失败:', error);
    } finally {
      setLoadingReplies(prev => ({ ...prev, [commentId]: false }));
    }
  }, [repliesMap]);

  const handleLike = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      const response = await postApi.like(postId);
      setPost(prev => ({
        ...prev,
        isLiked: response.data.liked,
        likesCount: response.data.likesCount
      }));
    } catch (error) {
      console.error('点赞失败:', error);
    }
  };

  const handleCollect = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      const response = await postApi.collect(postId);
      setPost(prev => ({
        ...prev,
        isCollected: response.data.collected,
        collectsCount: response.data.collectsCount
      }));
    } catch (error) {
      console.error('收藏失败:', error);
    }
  };

  const handleDelete = async () => {
    if (!confirm('确定要删除这篇帖子吗？')) return;

    try {
      await postApi.delete(postId);
      navigate('/');
    } catch (error) {
      console.error('删除帖子失败:', error);
    }
  };

  const handleToggleTop = async () => {
    try {
      const response = await postApi.toggleTop(postId);
      setPost(prev => ({
        ...prev,
        isTop: response.data.isTop
      }));
    } catch (error) {
      console.error('置顶失败:', error);
    }
  };

  const handleToggleFeatured = async () => {
    try {
      const response = await postApi.toggleFeatured(postId);
      setPost(prev => ({
        ...prev,
        isFeatured: response.data.isFeatured
      }));
    } catch (error) {
      console.error('加精失败:', error);
    }
  };

  const handleSubmitComment = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (!commentText.trim()) return;

    setSubmitting(true);
    try {
      const data = {
        content: commentText,
        postId,
        ...(replyTo && { parentId: replyTo.parentId || replyTo._id }),
        ...(replyTo && { replyToId: replyTo.authorId._id })
      };

      await commentApi.create(data);
      setCommentText('');
      setReplyTo(null);

      const response = await commentApi.getPostComments(postId, {
        page: commentPage,
        limit: 20,
        sort: 'new'
      });
      setComments(response.data.comments);
      setTotalComments(response.data.totalComments);

      setPost(prev => ({
        ...prev,
        commentsCount: prev.commentsCount + 1
      }));
    } catch (error) {
      console.error('评论失败:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCommentLike = async (commentId) => {
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      const response = await commentApi.like(commentId);
      setComments(prev => prev.map(c =>
        c._id === commentId
          ? { ...c, isLiked: response.data.liked, likesCount: response.data.likesCount }
          : c
      ));
    } catch (error) {
      console.error('点赞评论失败:', error);
    }
  };

  const handleReply = (comment) => {
    setReplyTo(comment);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  if (loading) {
    return <Loading text="加载中..." />;
  }

  if (!post) {
    return null;
  }

  return (
    <div className="space-y-6">
      <article className="card">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Link to={`/user/${post.authorId?._id}`}>
                <Avatar
                  src={post.authorId?.avatar}
                  fallback={post.authorId?.username}
                  size="lg"
                />
              </Link>
              <div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/user/${post.authorId?._id}`}
                    className="font-medium text-gray-900 hover:text-primary-600 transition-colors"
                  >
                    {post.authorId?.username}
                  </Link>
                  <Badge className={getRoleBadgeClass(post.authorId?.role)}>
                    {getRoleName(post.authorId?.role)}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <Clock className="w-3 h-3" />
                  <span>{formatDate(post.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {post.isTop && (
                <Badge variant="primary" className="flex items-center gap-1">
                  <Pin className="w-3 h-3" />
                  置顶
                </Badge>
              )}
              {post.isFeatured && (
                <Badge variant="success" className="flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  精华
                </Badge>
              )}

              {canManage && (
                <div className="relative">
                  <button
                    onClick={() => setShowMenu(!showMenu)}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>

                  {showMenu && (
                    <>
                      <div
                        className="fixed inset-0"
                        onClick={() => setShowMenu(false)}
                      />
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10">
                        {isAuthor && (
                          <Link
                            to={`/edit/${post._id}`}
                            onClick={() => setShowMenu(false)}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                          >
                            <Edit className="w-4 h-4" />
                            编辑
                          </Link>
                        )}

                        {isModerator && (
                          <>
                            <button
                              onClick={() => {
                                handleToggleTop();
                                setShowMenu(false);
                              }}
                              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 w-full text-left"
                            >
                              <Pin className="w-4 h-4" />
                              {post.isTop ? '取消置顶' : '置顶'}
                            </button>
                            <button
                              onClick={() => {
                                handleToggleFeatured();
                                setShowMenu(false);
                              }}
                              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 w-full text-left"
                            >
                              <Award className="w-4 h-4" />
                              {post.isFeatured ? '取消加精' : '加精'}
                            </button>
                          </>
                        )}

                        {canManage && (
                          <button
                            onClick={() => {
                              handleDelete();
                              setShowMenu(false);
                            }}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 w-full text-left"
                          >
                            <Trash2 className="w-4 h-4" />
                            删除
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4">
            <h1 className="text-2xl font-bold text-gray-900">{post.title}</h1>
          </div>

          <div className="flex items-center gap-4 mt-4 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <Eye className="w-4 h-4" />
              {post.viewsCount} 浏览
            </span>
            <span className="flex items-center gap-1">
              <MessageSquare className="w-4 h-4" />
              {post.commentsCount} 评论
            </span>
            <span className="flex items-center gap-1">
              <Heart className="w-4 h-4" />
              {post.likesCount} 点赞
            </span>
          </div>
        </div>

        <div className="p-6">
          <div className="markdown-content prose max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {post.content}
            </ReactMarkdown>
          </div>

          {post.tags && post.tags.length > 0 && (
            <div className="flex items-center gap-2 mt-6 pt-6 border-t border-gray-100">
              <span className="text-sm text-gray-500">标签:</span>
              {post.tags.map((tag, index) => (
                <Link
                  key={index}
                  to={`/search?q=${encodeURIComponent(tag)}`}
                  className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full text-sm hover:bg-primary-50 hover:text-primary-600 transition-colors"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={handleLike}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                post.isLiked
                  ? 'bg-red-50 text-red-600'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Heart className={`w-5 h-5 ${post.isLiked ? 'fill-current' : ''}`} />
              <span>{post.likesCount}</span>
            </button>
            <button
              onClick={handleCollect}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                post.isCollected
                  ? 'bg-primary-50 text-primary-600'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Bookmark className={`w-5 h-5 ${post.isCollected ? 'fill-current' : ''}`} />
              <span>{post.collectsCount}</span>
            </button>
            <button className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors">
              <Share2 className="w-5 h-5" />
              <span>分享</span>
            </button>
          </div>
        </div>
      </article>

      <div className="card" id="comments">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">
            评论 ({totalComments})
          </h2>
        </div>

        <div className="p-6 border-b border-gray-100">
          <div className="flex gap-4">
            <Avatar
              src={user?.avatar}
              fallback={user?.username || 'U'}
              size="md"
            />
            <div className="flex-1">
              {replyTo && (
                <div className="flex items-center gap-2 mb-2 text-sm text-gray-500">
                  <CornerUpRight className="w-4 h-4" />
                  回复{' '}
                  <span className="text-primary-600">@{replyTo.authorId?.username}</span>
                  <button
                    onClick={() => setReplyTo(null)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    取消
                  </button>
                </div>
              )}
              <Textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={user ? '写下你的评论...' : '请先登录后发表评论'}
                rows={3}
              />
              <div className="flex justify-end mt-3">
                <Button
                  onClick={handleSubmitComment}
                  isLoading={submitting}
                  disabled={!commentText.trim() || submitting}
                >
                  发表评论
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="divide-y divide-gray-100">
          {commentsLoading ? (
            <div className="p-6">
              <Loading text="加载评论中..." />
            </div>
          ) : comments.length > 0 ? (
            comments.map((comment) => (
              <div key={comment._id} className="p-6">
                <div className="flex gap-4">
                  <Link to={`/user/${comment.authorId?._id}`}>
                    <Avatar
                      src={comment.authorId?.avatar}
                      fallback={comment.authorId?.username}
                      size="md"
                    />
                  </Link>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Link
                        to={`/user/${comment.authorId?._id}`}
                        className="font-medium text-gray-900 hover:text-primary-600 transition-colors"
                      >
                        {comment.authorId?.username}
                      </Link>
                      <span className="text-sm text-gray-400">
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                    </div>
                    <p className="text-gray-700 whitespace-pre-wrap">
                      {comment.content}
                    </p>
                    <div className="flex items-center gap-4 mt-2">
                      <button
                        onClick={() => handleCommentLike(comment._id)}
                        className={`flex items-center gap-1 text-sm transition-colors ${
                          comment.isLiked
                            ? 'text-red-500'
                            : 'text-gray-500 hover:text-red-500'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${comment.isLiked ? 'fill-current' : ''}`} />
                        <span>{comment.likesCount}</span>
                      </button>
                      <button
                        onClick={() => handleReply(comment)}
                        className="flex items-center gap-1 text-sm text-gray-500 hover:text-primary-600 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        回复
                      </button>
                    </div>

                    {comment.repliesCount > 0 && (
                      <div className="mt-4">
                        {!repliesMap[comment._id]?.length ? (
                          <button
                            onClick={() => fetchReplies(comment._id)}
                            className="flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700 transition-colors"
                          >
                            {loadingReplies[comment._id] ? (
                              '加载中...'
                            ) : (
                              <>
                                <ArrowUp className="w-4 h-4 rotate-90" />
                                查看 {comment.repliesCount} 条回复
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="space-y-4 border-l-2 border-gray-200 pl-4">
                            {repliesMap[comment._id].map((reply) => (
                              <div key={reply._id} className="flex gap-3">
                                <Link to={`/user/${reply.authorId?._id}`}>
                                  <Avatar
                                    src={reply.authorId?.avatar}
                                    fallback={reply.authorId?.username}
                                    size="sm"
                                  />
                                </Link>
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Link
                                      to={`/user/${reply.authorId?._id}`}
                                      className="font-medium text-gray-900 hover:text-primary-600 transition-colors text-sm"
                                    >
                                      {reply.authorId?.username}
                                    </Link>
                                    {reply.replyToId && (
                                      <span className="text-sm text-gray-400">
                                        回复 @{reply.replyToId?.username || '用户'}
                                      </span>
                                    )}
                                    <span className="text-sm text-gray-400">
                                      {formatRelativeTime(reply.createdAt)}
                                    </span>
                                  </div>
                                  <p className="text-gray-700 text-sm">
                                    {reply.content}
                                  </p>
                                  <div className="flex items-center gap-4 mt-1">
                                    <button
                                      onClick={() => handleCommentLike(reply._id)}
                                      className={`flex items-center gap-1 text-xs transition-colors ${
                                        reply.isLiked
                                          ? 'text-red-500'
                                          : 'text-gray-500 hover:text-red-500'
                                      }`}
                                    >
                                      <Heart className={`w-3 h-3 ${reply.isLiked ? 'fill-current' : ''}`} />
                                      <span>{reply.likesCount}</span>
                                    </button>
                                    <button
                                      onClick={() => handleReply(reply)}
                                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-primary-600 transition-colors"
                                    >
                                      回复
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-6">
              <p className="text-center text-gray-500">暂无评论，快来发表第一条评论吧！</p>
            </div>
          )}
        </div>

        {commentTotalPages > 1 && (
          <div className="p-6 border-t border-gray-100">
            <Pagination
              currentPage={commentPage}
              totalPages={commentTotalPages}
              onPageChange={setCommentPage}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default PostDetail;
