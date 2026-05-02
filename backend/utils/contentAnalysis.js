const AGGRESSIVE_KEYWORDS = {
  insult: [
    '傻逼', '白痴', '脑残', '智障', '废物', '垃圾', '蠢货', '笨蛋',
    '贱人', '杂种', '狗屎', '屁话', '扯淡', '滚蛋', '去死', '闭嘴',
    '不要脸', '厚脸皮', '无耻', '下流', '卑鄙', '恶心', '变态', '神经病',
    'sb', 'nc', 'zz', 'fw', 'lj', 'cxk', 'nmsl', 'cnm', '草你妈', '操你妈',
    'fuck', 'shit', 'asshole', 'bitch', 'idiot', 'stupid', 'dumb', 'moron'
  ],
  threat: [
    '弄死你', '打死你', '杀了你', '砍死你', '捅死你', '揍你', '打你',
    '找你麻烦', '让你好看', '不会放过你', '等着瞧', '你等着',
    '等着', '我记住你了', '你给我等着', '小心点', '你小心',
    'kill', 'murder', 'hurt', 'beat', 'threaten'
  ],
  hate_speech: [
    '种族歧视', '黑鬼', '黄皮', '白皮', '支那', '鬼子', '棒子', '阿三',
    '地域黑', '河南人', '东北人', '上海人', '北京人', '广东人',
    '性别歧视', '女司机', '男的都', '女的都', '直男癌', '女权婊',
    '同性恋', '基佬', '蕾丝', '人妖', '变态', '歧视', '偏见'
  ],
  harassment: [
    '骚扰', '跟踪', '尾随', '人肉', '人肉搜索', '曝光', '泄露隐私',
    '家庭住址', '电话', '手机号', '身份证', '单位', '学校', '家人',
    '我知道你住', '我去过你', '我认识你', '你家人', '你爸妈', '你孩子',
    'stalk', 'harass', 'dox', 'expose', 'privacy'
  ],
  spam: [
    '加微信', '加qq', '联系我', '私聊', '广告', '推广', '兼职', '赚钱',
    '点击链接', '扫描二维码', '加群', '入群', '微信群', 'QQ群',
    '代刷', '代练', '卖号', '收号', '交易', '购买', '出售',
    'spam', 'advertisement', 'ad', 'promotion', 'click here'
  ]
};

const HARMONY_KEYWORDS = [
  '谢谢你', '感谢', '谢谢', '感谢分享', '说得好', '有道理',
  '学习了', '学到了', '受教了', '厉害', '高手', '大佬', '大神',
  '支持', '赞同', '同意', '说得对', '很有帮助', '感谢解答',
  'peaceful', 'harmonious', 'thankful', 'grateful', 'helpful'
];

const TECHNICAL_KEYWORDS = [
  'javascript', 'js', 'python', 'java', 'c++', 'c#', 'go', 'rust',
  'typescript', 'ts', 'nodejs', 'react', 'vue', 'angular', 'nextjs',
  'nuxt', 'svelte', 'solidjs', 'spring', 'django', 'flask', 'fastapi',
  'express', 'koa', 'nestjs', 'mysql', 'postgres', 'mongodb', 'redis',
  'elasticsearch', 'kafka', 'rabbitmq', 'docker', 'kubernetes', 'k8s',
  'aws', 'azure', 'gcp', '阿里云', '腾讯云', '华为云', '服务器',
  '算法', '数据结构', 'leetcode', '面试', '笔试', '架构', '设计模式',
  '性能优化', '并发', '多线程', '异步', '同步', '锁', '事务',
  'api', 'restful', 'graphql', 'websocket', 'http', 'https', 'tcp', 'udp',
  'git', 'github', 'gitlab', 'ci/cd', 'devops', '测试', '单元测试',
  '集成测试', '自动化测试', 'bug', '调试', 'debug', '日志', '监控'
];

const analyzeContent = (content) => {
  if (!content || typeof content !== 'string') {
    return {
      isAggressive: false,
      aggressiveScore: 0,
      aggressiveTypes: [],
      detectedBy: 'rule_based',
      totalMatches: 0
    };
  }

  const lowerContent = content.toLowerCase();
  let totalMatches = 0;
  const matchedTypes = new Set();
  const matchedWords = [];

  Object.entries(AGGRESSIVE_KEYWORDS).forEach(([type, keywords]) => {
    keywords.forEach(keyword => {
      const regex = new RegExp(escapeRegExp(keyword), 'gi');
      const matches = lowerContent.match(regex);
      if (matches) {
        totalMatches += matches.length;
        matchedTypes.add(type);
        matchedWords.push(...matches);
      }
    });
  });

  let aggressiveScore = 0;
  const matchedTypesArray = Array.from(matchedTypes);

  if (totalMatches >= 1) {
    aggressiveScore = Math.min(totalMatches * 15, 100);
  }

  if (matchedTypesArray.includes('threat') || matchedTypesArray.includes('hate_speech')) {
    aggressiveScore = Math.min(aggressiveScore + 30, 100);
  }

  const isAggressive = aggressiveScore >= 30;

  return {
    isAggressive,
    aggressiveScore,
    aggressiveTypes: matchedTypesArray,
    detectedBy: 'rule_based',
    totalMatches,
    matchedWords: matchedWords.slice(0, 10)
  };
};

const analyzeForHarmony = (content) => {
  if (!content || typeof content !== 'string') {
    return {
      isHarmonious: false,
      harmonyScore: 0,
      matchedKeywords: []
    };
  }

  const lowerContent = content.toLowerCase();
  let totalMatches = 0;
  const matchedKeywords = [];

  HARMONY_KEYWORDS.forEach(keyword => {
    const regex = new RegExp(escapeRegExp(keyword), 'gi');
    const matches = lowerContent.match(regex);
    if (matches) {
      totalMatches += matches.length;
      matchedKeywords.push(...matches);
    }
  });

  const harmonyScore = Math.min(totalMatches * 10, 100);
  const isHarmonious = harmonyScore >= 20;

  return {
    isHarmonious,
    harmonyScore,
    matchedKeywords: matchedKeywords.slice(0, 10)
  };
};

const analyzeForTechnical = (content, tags = []) => {
  if (!content || typeof content !== 'string') {
    return {
      isTechnical: false,
      technicalScore: 0,
      technicalKeywords: [],
      technicalTags: []
    };
  }

  const lowerContent = content.toLowerCase();
  let totalMatches = 0;
  const matchedKeywords = [];
  const detectedTags = new Set();

  TECHNICAL_KEYWORDS.forEach(keyword => {
    const regex = new RegExp(`\\b${escapeRegExp(keyword)}\\b`, 'gi');
    const matches = lowerContent.match(regex);
    if (matches) {
      totalMatches += matches.length;
      matchedKeywords.push(...matches);
      detectedTags.add(keyword.toLowerCase());
    }
  });

  if (tags && Array.isArray(tags)) {
    tags.forEach(tag => {
      const lowerTag = tag.toLowerCase();
      if (TECHNICAL_KEYWORDS.includes(lowerTag) || 
          TECHNICAL_KEYWORDS.some(kw => lowerTag.includes(kw))) {
        detectedTags.add(lowerTag);
        totalMatches += 5;
      }
    });
  }

  const technicalScore = Math.min(totalMatches * 5, 100);
  const isTechnical = technicalScore >= 20 || detectedTags.size >= 3;

  const qualityIndicators = calculateQualityIndicators(content);

  return {
    isTechnical,
    technicalScore,
    technicalKeywords: [...new Set(matchedKeywords)].slice(0, 20),
    technicalTags: Array.from(detectedTags).slice(0, 10),
    ...qualityIndicators
  };
};

const calculateQualityIndicators = (content) => {
  if (!content || typeof content !== 'string') {
    return {
      wordCount: 0,
      readingTime: 0,
      codeBlockCount: 0,
      linkCount: 0,
      imageCount: 0
    };
  }

  const words = content.trim().split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;
  const readingTime = Math.ceil(wordCount / 300);

  const codeBlockRegex = /```[\s\S]*?```/g;
  const codeBlockCount = (content.match(codeBlockRegex) || []).length;

  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)|https?:\/\/[^\s]+/g;
  const linkCount = (content.match(linkRegex) || []).length;

  const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  const imageCount = (content.match(imageRegex) || []).length;

  return {
    wordCount,
    readingTime,
    codeBlockCount,
    linkCount,
    imageCount
  };
};

const calculatePostQuality = (post, comments = [], likes = []) => {
  let qualityScore = 0;

  if (post.content) {
    const contentLength = post.content.length;
    if (contentLength >= 1000) qualityScore += 15;
    else if (contentLength >= 500) qualityScore += 10;
    else if (contentLength >= 200) qualityScore += 5;

    const indicators = calculateQualityIndicators(post.content);
    qualityScore += Math.min(indicators.codeBlockCount * 5, 20);
    qualityScore += Math.min(indicators.linkCount * 3, 15);
  }

  if (post.likesCount) {
    if (post.likesCount >= 100) qualityScore += 20;
    else if (post.likesCount >= 50) qualityScore += 15;
    else if (post.likesCount >= 20) qualityScore += 10;
    else if (post.likesCount >= 10) qualityScore += 5;
  }

  if (post.commentsCount) {
    if (post.commentsCount >= 50) qualityScore += 15;
    else if (post.commentsCount >= 20) qualityScore += 10;
    else if (post.commentsCount >= 10) qualityScore += 5;
  }

  if (post.viewsCount) {
    if (post.viewsCount >= 10000) qualityScore += 15;
    else if (post.viewsCount >= 5000) qualityScore += 10;
    else if (post.viewsCount >= 1000) qualityScore += 5;
  }

  if (post.isFeatured) qualityScore += 30;
  if (post.isTop) qualityScore += 10;

  if (comments && comments.length > 0) {
    const harmonyComments = comments.filter(c => {
      if (!c.content) return false;
      const analysis = analyzeForHarmony(c.content);
      return analysis.isHarmonious;
    });
    const harmonyRatio = harmonyComments.length / comments.length;
    if (harmonyRatio >= 0.5) qualityScore += 10;
  }

  qualityScore = Math.min(qualityScore, 100);
  const isQualityPost = qualityScore >= 60;

  return {
    qualityScore,
    isQualityPost
  };
};

const escapeRegExp = (string) => {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const MODERATION_THRESHOLDS = {
  AUTO_HIDE_SCORE: 70,
  PENDING_REVIEW_SCORE: 40,
  COOLING_DURATION_HOURS: 24,
  COOLING_REPORT_THRESHOLD: 10,
  COOLING_AGGRESSIVE_PERCENTAGE: 0.30,
  COOLING_MIN_COMMENTS_FOR_PERCENTAGE: 5
};

const shouldAutoHide = (aggressiveScore) => {
  return aggressiveScore >= MODERATION_THRESHOLDS.AUTO_HIDE_SCORE;
};

const needsReview = (aggressiveScore) => {
  return aggressiveScore >= MODERATION_THRESHOLDS.PENDING_REVIEW_SCORE && 
         aggressiveScore < MODERATION_THRESHOLDS.AUTO_HIDE_SCORE;
};

const shouldEnterCoolingPeriod = (post) => {
  if (!post) return { shouldCool: false, reason: null };

  const {
    aggressiveCommentsCount = 0,
    reportsCount = 0,
    commentsCount = 0
  } = post;

  if (reportsCount >= MODERATION_THRESHOLDS.COOLING_REPORT_THRESHOLD) {
    return {
      shouldCool: true,
      reason: 'multiple_reports',
      triggerType: 'report_count',
      triggerCount: reportsCount,
      threshold: MODERATION_THRESHOLDS.COOLING_REPORT_THRESHOLD,
      durationHours: MODERATION_THRESHOLDS.COOLING_DURATION_HOURS
    };
  }

  if (commentsCount >= MODERATION_THRESHOLDS.COOLING_MIN_COMMENTS_FOR_PERCENTAGE) {
    const aggressivePercentage = aggressiveCommentsCount / commentsCount;
    if (aggressivePercentage >= MODERATION_THRESHOLDS.COOLING_AGGRESSIVE_PERCENTAGE) {
      return {
        shouldCool: true,
        reason: 'aggressive_comments',
        triggerType: 'aggressive_percentage',
        triggerCount: aggressiveCommentsCount,
        totalComments: commentsCount,
        percentage: Math.round(aggressivePercentage * 100),
        thresholdPercentage: Math.round(MODERATION_THRESHOLDS.COOLING_AGGRESSIVE_PERCENTAGE * 100),
        durationHours: MODERATION_THRESHOLDS.COOLING_DURATION_HOURS
      };
    }
  }

  return { shouldCool: false, reason: null };
};

module.exports = {
  analyzeContent,
  analyzeForHarmony,
  analyzeForTechnical,
  calculateQualityIndicators,
  calculatePostQuality,
  shouldAutoHide,
  needsReview,
  shouldEnterCoolingPeriod,
  MODERATION_THRESHOLDS,
  AGGRESSIVE_KEYWORDS,
  HARMONY_KEYWORDS,
  TECHNICAL_KEYWORDS
};
