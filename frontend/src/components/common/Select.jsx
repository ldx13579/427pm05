import { cn } from '../../utils';
import { ChevronDown } from 'lucide-react';

const Select = ({
  label,
  error,
  options = [],
  placeholder = '请选择',
  className = '',
  labelClassName = '',
  selectClassName = '',
  value,
  onChange,
  ...props
}) => {
  return (
    <div className={cn('space-y-1', className)}>
      {label && (
        <label className={cn(
          'block text-sm font-medium text-gray-700',
          labelClassName
        )}>
          {label}
        </label>
      )}
      <div className="relative">
        <select
          value={value || ''}
          onChange={onChange}
          className={cn(
            'w-full px-4 py-2 border rounded-lg text-gray-900 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all appearance-none bg-white cursor-pointer',
            error ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : 'border-gray-300',
            !value && 'text-gray-400',
            selectClassName
          )}
          {...props}
        >
          <option value="" disabled>{placeholder}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
      </div>
      {error && (
        <p className="text-sm text-red-500">{error}</p>
      )}
    </div>
  );
};

export default Select;
