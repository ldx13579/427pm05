import { cn, getDefaultAvatar } from '../../utils';

const Avatar = ({
  src,
  alt = '',
  size = 'md',
  className = '',
  fallback,
  ...props
}) => {
  const sizes = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-12 h-12 text-lg',
    xl: 'w-16 h-16 text-xl'
  };

  const imageSrc = src || (fallback ? getDefaultAvatar(fallback) : undefined);

  return (
    <img
      src={imageSrc}
      alt={alt}
      className={cn(
        'rounded-full object-cover bg-gray-200',
        sizes[size],
        className
      )}
      onError={(e) => {
        e.target.src = fallback ? getDefaultAvatar(fallback) : 'https://ui-avatars.com/api/?name=U&background=94a3b8&color=fff&size=128';
      }}
      {...props}
    />
  );
};

export default Avatar;
