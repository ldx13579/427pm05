import { cn } from '../../utils';
import { X, AlertCircle, CheckCircle, Info } from 'lucide-react';

const Alert = ({
  type = 'info',
  title,
  message,
  onClose,
  className = '',
  ...props
}) => {
  const types = {
    info: {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      text: 'text-blue-800',
      icon: Info,
      iconColor: 'text-blue-500'
    },
    success: {
      bg: 'bg-green-50',
      border: 'border-green-200',
      text: 'text-green-800',
      icon: CheckCircle,
      iconColor: 'text-green-500'
    },
    error: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      text: 'text-red-800',
      icon: AlertCircle,
      iconColor: 'text-red-500'
    },
    warning: {
      bg: 'bg-yellow-50',
      border: 'border-yellow-200',
      text: 'text-yellow-800',
      icon: AlertCircle,
      iconColor: 'text-yellow-500'
    }
  };

  const currentType = types[type];
  const Icon = currentType.icon;

  return (
    <div
      className={cn(
        'flex items-start gap-3 p-4 rounded-lg border',
        currentType.bg,
        currentType.border,
        className
      )}
      {...props}
    >
      <Icon className={cn('w-5 h-5 flex-shrink-0 mt-0.5', currentType.iconColor)} />
      <div className="flex-1">
        {title && (
          <h4 className={cn('font-medium', currentType.text)}>{title}</h4>
        )}
        {message && (
          <p className={cn('text-sm mt-1', currentType.text)}>{message}</p>
        )}
      </div>
      {onClose && (
        <button
          onClick={onClose}
          className={cn('flex-shrink-0 p-1 rounded hover:bg-black/5 transition-colors', currentType.text)}
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export default Alert;
