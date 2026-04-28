import { cn } from '../../utils';
import { FileText, MessageSquare, User, Search } from 'lucide-react';

const EmptyState = ({
  icon = 'default',
  title = '暂无数据',
  description = '',
  action,
  className = '',
  ...props
}) => {
  const icons = {
    default: FileText,
    posts: FileText,
    comments: MessageSquare,
    users: User,
    search: Search
  };

  const Icon = icons[icon] || icons.default;

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-16 px-4 text-center',
        className
      )}
      {...props}
    >
      <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-gray-400" />
      </div>
      <h3 className="text-lg font-medium text-gray-900 mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-gray-500 mb-4 max-w-xs">{description}</p>
      )}
      {action}
    </div>
  );
};

export default EmptyState;
