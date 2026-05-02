import { Link } from 'react-router-dom';
import { Heart, MessageSquare, Eye, Clock, Pin, Award } from 'lucide-react';
import Avatar from '../common/Avatar';
import Badge from '../common/Badge';
import { formatRelativeTime, truncateText, formatNumber } from '../../utils';

const PostCard = ({ post }) => {
  if (!post) return null;

  return (
    <article className="card p-4 hover:shadow-md transition-shadow">
      <div className="flex gap-4">
        <Link to={`/user/${post.authorId?._id}`} className="flex-shrink-0">
          <Avatar
            src={post.authorId?.avatar}
            fallback={post.authorId?.username}
            size="lg"
          />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Link
              to={`/user/${post.authorId?._id}`}
              className="font-medium text-gray-900 hover:text-primary-600 transition-colors"
            >
              {post.authorId?.username}
            </Link>
            <Badge variant={post.authorId?.role === 'admin' ? 'purple' : post.authorId?.role === 'moderator' ? 'primary' : 'default'}>
              {post.authorId?.role === 'admin' ? '管理员' : post.authorId?.role === 'moderator' ? '版主' : '用户'}
            </Badge>
            <span className="text-sm text-gray-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatRelativeTime(post.createdAt)}
            </span>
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
          </div>

          <Link to={`/post/${post._id}`}>
            <h2 className="text-lg font-semibold text-gray-900 hover:text-primary-600 transition-colors line-clamp-2">
              {post.title}
            </h2>
          </Link>

          <p className="text-sm text-gray-500 mt-1 line-clamp-2">
            {truncateText(post.summary || post.content, 150)}
          </p>

          <div className="flex items-center gap-4 mt-3">
            {post.categoryId && (
              <Link
                to={`/category/${post.categoryId.slug}`}
                className="flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs hover:bg-primary-50 hover:text-primary-600 transition-colors"
              >
                <span style={{ color: post.categoryId.color }}>●</span>
                {post.categoryId.name}
              </Link>
            )}

            {post.tags && post.tags.length > 0 && (
              <div className="flex items-center gap-1">
                {post.tags.slice(0, 3).map((tag, index) => (
                  <Link
                    key={index}
                    to={`/search?q=${encodeURIComponent(tag)}`}
                    className="text-xs text-gray-500 hover:text-primary-600 transition-colors"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
            <Link
              to={`/post/${post._id}`}
              className="flex items-center gap-1 hover:text-primary-600 transition-colors"
            >
              <Eye className="w-4 h-4" />
              {formatNumber(post.viewsCount)} 浏览
            </Link>
            <Link
              to={`/post/${post._id}#comments`}
              className="flex items-center gap-1 hover:text-primary-600 transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              {formatNumber(post.commentsCount)} 评论
            </Link>
            <span className="flex items-center gap-1">
              <Heart className="w-4 h-4" />
              {formatNumber(post.likesCount)} 点赞
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};

export default PostCard;
