import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.locale('zh-cn');
dayjs.extend(relativeTime);

export const formatDate = (date, format = 'YYYY-MM-DD HH:mm') => {
  if (!date) return '';
  return dayjs(date).format(format);
};

export const formatRelativeTime = (date) => {
  if (!date) return '';
  return dayjs(date).fromNow();
};

export const formatNumber = (num) => {
  if (!num) return '0';
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
};

export const truncateText = (text, maxLength = 150) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

export const getRoleName = (role) => {
  const roles = {
    user: '普通用户',
    moderator: '版主',
    admin: '管理员'
  };
  return roles[role] || role;
};

export const getRoleBadgeClass = (role) => {
  const classes = {
    user: 'bg-gray-100 text-gray-600',
    moderator: 'bg-blue-100 text-blue-700',
    admin: 'bg-purple-100 text-purple-700'
  };
  return classes[role] || 'bg-gray-100 text-gray-600';
};

export const getStatusName = (status) => {
  const statuses = {
    active: '正常',
    banned: '已封禁',
    pending: '待审核'
  };
  return statuses[status] || status;
};

export const getStatusBadgeClass = (status) => {
  const classes = {
    active: 'bg-green-100 text-green-700',
    banned: 'bg-red-100 text-red-700',
    pending: 'bg-yellow-100 text-yellow-700'
  };
  return classes[status] || 'bg-gray-100 text-gray-600';
};

export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

export const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

export const isValidPhone = (phone) => {
  return /^1[3-9]\d{9}$/.test(phone);
};

export const cn = (...args) => {
  return args.filter(Boolean).join(' ');
};

export const getDefaultAvatar = (username) => {
  const firstChar = username ? username.charAt(0).toUpperCase() : 'U';
  const colors = [
    '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
    '#ec4899', '#06b6d4', '#84cc16'
  ];
  const colorIndex = username ? username.charCodeAt(0) % colors.length : 0;
  const color = colors[colorIndex];
  
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(firstChar)}&background=${color.substring(1)}&color=fff&size=128`;
};
