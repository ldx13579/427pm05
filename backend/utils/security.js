const createDOMPurify = () => {
  const htmlEntityMap = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '/': '&#x2F;',
    '`': '&#x60;',
    '=': '&#x3D;'
  };

  const escapeHtml = (text) => {
    if (typeof text !== 'string') return text;
    return text.replace(/[&<>"'`=\/]/g, (char) => htmlEntityMap[char]);
  };

  const allowedTags = [
    'a', 'b', 'i', 'em', 'strong', 'p', 'br', 'hr',
    'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'img', 'span', 'div'
  ];

  const allowedAttributes = {
    'a': ['href', 'title', 'target'],
    'img': ['src', 'alt', 'title', 'width', 'height'],
    'td': ['colspan', 'rowspan'],
    'th': ['colspan', 'rowspan'],
    'table': ['border', 'cellpadding', 'cellspacing'],
    '*': ['class', 'style']
  };

  const allowedSchemes = ['http', 'https', 'mailto', 'tel'];

  const sanitize = (html) => {
    if (typeof html !== 'string' || html.trim() === '') {
      return '';
    }

    let result = html;

    result = result.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    result = result.replace(/<javascript:[\s\S]*?>/gi, '');
    result = result.replace(/javascript:/gi, '#');
    result = result.replace(/on\w+="[^"]*"/gi, '');
    result = result.replace(/on\w+='[^']*'/gi, '');
    result = result.replace(/on\w+=\w+/gi, '');
    result = result.replace(/data:\s*text\/javascript/gi, '#');

    return result;
  };

  const sanitizeMarkdown = (content) => {
    if (typeof content !== 'string' || content.trim() === '') {
      return '';
    }

    let result = content;

    result = result.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '[removed]');
    result = result.replace(/javascript:/gi, '#');
    result = result.replace(/on\w+=/gi, 'data-removed=');

    return result;
  };

  const sanitizeText = (text) => {
    if (typeof text !== 'string' || text.trim() === '') {
      return '';
    }

    let result = text;

    result = result.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    result = result.replace(/javascript:/gi, '#');
    result = result.replace(/on\w+=/gi, '');

    return result;
  };

  const validateContentLength = (content, maxLength = 2000) => {
    if (typeof content !== 'string') {
      return { valid: false, message: '内容必须是字符串' };
    }

    if (content.trim().length === 0) {
      return { valid: false, message: '内容不能为空' };
    }

    if (content.length > maxLength) {
      return {
        valid: false,
        message: `内容长度不能超过 ${maxLength} 个字符（当前：${content.length} 个字符）`
      };
    }

    return { valid: true };
  };

  const validateTitleLength = (title, maxLength = 200, minLength = 5) => {
    if (typeof title !== 'string') {
      return { valid: false, message: '标题必须是字符串' };
    }

    if (title.trim().length === 0) {
      return { valid: false, message: '标题不能为空' };
    }

    if (title.length < minLength) {
      return { valid: false, message: `标题至少需要 ${minLength} 个字符` };
    }

    if (title.length > maxLength) {
      return {
        valid: false,
        message: `标题长度不能超过 ${maxLength} 个字符`
      };
    }

    return { valid: true };
  };

  const stripHtml = (html) => {
    if (typeof html !== 'string') {
      return html;
    }
    return html.replace(/<[^>]*>/g, '');
  };

  return {
    escapeHtml,
    sanitize,
    sanitizeMarkdown,
    sanitizeText,
    validateContentLength,
    validateTitleLength,
    stripHtml,
    allowedTags,
    allowedAttributes,
    allowedSchemes
  };
};

const xss = createDOMPurify();

const filterXSS = (content, options = {}) => {
  const {
    stripTags = false,
    escapeHtml = false,
    maxLength = null
  } = options;

  if (typeof content !== 'string') {
    return content;
  }

  let result = content;

  if (stripTags) {
    result = xss.stripHtml(result);
  }

  if (escapeHtml) {
    result = xss.escapeHtml(result);
  }

  if (!stripTags && !escapeHtml) {
    result = xss.sanitize(result);
  }

  if (maxLength && result.length > maxLength) {
    result = result.substring(0, maxLength);
  }

  return result;
};

module.exports = {
  xss,
  filterXSS,
  createDOMPurify
};
