import { cn } from '../../utils';
import Spinner from './Spinner';

const Loading = ({
  text = '加载中...',
  fullScreen = false,
  className = '',
  ...props
}) => {
  if (fullScreen) {
    return (
      <div
        className={cn(
          'fixed inset-0 flex items-center justify-center bg-white/80 z-50',
          className
        )}
        {...props}
      >
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" />
          {text && <span className="text-gray-500 text-sm">{text}</span>}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-12',
        className
      )}
      {...props}
    >
      <Spinner size="lg" />
      {text && <span className="text-gray-500 text-sm mt-3">{text}</span>}
    </div>
  );
};

export default Loading;
