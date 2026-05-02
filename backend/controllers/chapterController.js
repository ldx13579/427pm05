const mongoose = require('mongoose');
const Chapter = require('../models/Chapter');
const ChapterProgress = require('../models/ChapterProgress');
const ChapterNote = require('../models/ChapterNote');
const Post = require('../models/Post');
const User = require('../models/User');
const { calculateQualityIndicators, analyzeForTechnical } = require('../utils/contentAnalysis');

const createChapter = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { postId } = req.params;
      const { title, content, htmlContent, summary, status, isPaid, price, chapterNumber } = req.body;
      const authorId = req.user._id;

      const post = await Post.findById(postId).session(session);

      if (!post) {
        return res.status(404).json({ message: '帖子不存在' });
      }

      if (post.authorId.toString() !== authorId.toString() &&
          req.user.role !== 'admin') {
        return res.status(403).json({ message: '无权在此帖子下创建章节' });
      }

      if (post.status !== 'published' && post.status !== 'draft') {
        return res.status(400).json({ message: '无法在此状态的帖子下创建章节' });
      }

      if (post.isCooling) {
        return res.status(400).json({ message: '帖子处于冷静期，无法创建新章节' });
      }

      let targetChapterNumber = chapterNumber;
      if (!targetChapterNumber) {
        const maxChapter = await Chapter.findOne(
          { postId },
          'chapterNumber',
          { sort: { chapterNumber: -1 }, session }
        );
        targetChapterNumber = maxChapter ? maxChapter.chapterNumber + 1 : 1;
      }

      const existingChapter = await Chapter.findOne(
        { postId, chapterNumber: targetChapterNumber },
        null,
        { session }
      );

      if (existingChapter) {
        return res.status(400).json({ message: `章节号 ${targetChapterNumber} 已存在' });
      }

      const indicators = calculateQualityIndicators(content);
      const technicalAnalysis = analyzeForTechnical(content, post.tags);

      const chapterData = {
        postId,
        authorId,
        title: title || `第 ${targetChapterNumber} 章`,
        chapterNumber: targetChapterNumber,
        content,
        htmlContent: htmlContent || '',
        summary: summary || content.substring(0, Math.min(content.length, 300)),
        status: status || 'draft',
        isPaid: isPaid || false,
        price: price || 0,
        wordCount: indicators.wordCount,
        readingTime: indicators.readingTime
      };

      const chapter = await Chapter.create([chapterData], { session });

      const newChapter = chapter[0];

      await Post.findByIdAndUpdate(
        postId,
        {
          $inc: {
            totalChapters: 1,
            totalWordCount: indicators.wordCount,
            totalReadingTime: indicators.readingTime
          },
          $set: {
            isSerialized: true,
            isTechnicalPost: technicalAnalysis.isTechnical,
            technicalTags: technicalAnalysis.technicalTags,
            lastChapterUpdatedAt: new Date()
          }
        },
        { session }
      );

      if (status === 'published') {
        await Post.findByIdAndUpdate(
          postId,
          { $inc: { publishedChapters: 1 } },
          { session }
        );
      }

      res.status(201).json({
        message: '章节创建成功',
        chapter: {
          _id: newChapter._id,
          postId: newChapter.postId,
          chapterNumber: newChapter.chapterNumber,
          title: newChapter.title,
          status: newChapter.status,
          wordCount: newChapter.wordCount,
          readingTime: newChapter.readingTime,
          createdAt: newChapter.createdAt
        }
      });
    });
  } catch (error) {
    console.error('创建章节错误:', error);
    res.status(500).json({ message: '创建章节失败' });
  } finally {
    await session.endSession();
  }
};

const getChapterById = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const userId = req.user?._id;

    const chapter = await Chapter.findById(chapterId)
      .populate('authorId', 'username avatar role');

    if (!chapter) {
      return res.status(404).json({ message: '章节不存在' });
    }

    if (chapter.status === 'deleted') {
      return res.status(404).json({ message: '章节不存在' });
    }

    const post = await Post.findById(chapter.postId);
    if (!post || post.status === 'deleted' || post.status === 'hidden') {
      return res.status(404).json({ message: '帖子不存在' });
    }

    if (chapter.isPaid && userId) {
      const hasAccess = chapter.authorId.toString() === userId.toString() ||
        req.user.role === 'admin' ||
        req.user.role === 'moderator';

      if (!hasAccess) {
        return res.status(200).json({
          chapter: {
            _id: chapter._id,
            postId: chapter.postId,
            chapterNumber: chapter.chapterNumber,
            title: chapter.title,
            summary: chapter.summary,
            isPaid: true,
            price: chapter.price,
            authorId: chapter.authorId,
            viewsCount: chapter.viewsCount,
            createdAt: chapter.createdAt
          },
          needsPayment: true,
          message: '此章节需要付费阅读'
        });
      }
    }

    await Chapter.findByIdAndUpdate(chapterId, {
      $inc: { viewsCount: 1 },
      $set: { lastReadAt: new Date() }
    });

    if (userId) {
      await ChapterProgress.findOneAndUpdate(
        { userId, postId: chapter.postId, chapterId },
        {
          $set: {
            isRead: true,
            lastReadAt: new Date()
          },
          $inc: { readCount: 1 },
          $setOnInsert: {
            userId,
            postId: chapter.postId,
            chapterId
          }
        },
        { upsert: true }
      );

      const existingProgress = await ChapterProgress.findOne({
        userId,
        postId: chapter.postId,
        chapterId
      });
      
      if (!existingProgress) {
        await Chapter.findByIdAndUpdate(chapterId, {
          $inc: { uniqueViewsCount: 1 }
        });
      }
    }

    let userProgress = null;
    if (userId) {
      userProgress = await ChapterProgress.findOne({
        userId,
        postId: chapter.postId,
        chapterId
      });
    }

    res.status(200).json({
      chapter: {
        ...chapter.toObject(),
        post: post ? { _id: post._id, title: post.title } : null
      },
      userProgress
    });
  } catch (error) {
    console.error('获取章节详情错误:', error);
    res.status(500).json({ message: '获取章节失败' });
  }
};

const getPostChapters = async (req, res) => {
  try {
    const { postId } = req.params;
    const { status, page = 1, limit = 50, sortBy = 'chapterNumber', sortOrder = 'asc' } = req.query;
    const userId = req.user?._id;

    const post = await Post.findById(postId);
    if (!post || post.status === 'deleted') {
      return res.status(404).json({ message: '帖子不存在' });
    }

    const query = { postId, status: { $ne: 'deleted' } };
    if (status) query.status = status;

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const total = await Chapter.countDocuments(query);

    const chapters = await Chapter.find(query)
      .sort(sortOptions)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate('authorId', 'username avatar');

    let userProgresses = [];
    if (userId) {
      userProgresses = await ChapterProgress.find({
        userId,
        postId,
        chapterId: { $in: chapters.map(c => c._id) }
      });
    }

    const progressMap = {};
    userProgresses.forEach(p => {
      progressMap[p.chapterId.toString()] = p;
    });

    const chaptersWithProgress = chapters.map(chapter => ({
      ...chapter.toObject(),
      userProgress: progressMap[chapter._id.toString()] || null
    }));

    res.status(200).json({
      post: {
        _id: post._id,
        title: post.title,
        isSerialized: post.isSerialized,
        totalChapters: post.totalChapters,
        publishedChapters: post.publishedChapters,
        totalWordCount: post.totalWordCount
      },
      chapters: chaptersWithProgress,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取帖子章节列表错误:', error);
    res.status(500).json({ message: '获取章节列表失败' });
  }
};

const updateChapter = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { chapterId } = req.params;
      const { title, content, htmlContent, summary, status, isPaid, price } = req.body;
      const userId = req.user._id;

      const chapter = await Chapter.findById(chapterId).session(session);

      if (!chapter) {
        return res.status(404).json({ message: '章节不存在' });
      }

      if (chapter.status === 'deleted') {
        return res.status(400).json({ message: '章节已删除，无法修改' });
      }

      if (chapter.authorId.toString() !== userId.toString() &&
          req.user.role !== 'admin') {
        return res.status(403).json({ message: '无权修改此章节' });
      }

      const oldWordCount = chapter.wordCount;
      const oldReadingTime = chapter.readingTime;
      const oldStatus = chapter.status;

      if (title) chapter.title = title;
      if (content !== undefined) {
        chapter.content = content;
        const indicators = calculateQualityIndicators(content);
        chapter.wordCount = indicators.wordCount;
        chapter.readingTime = indicators.readingTime;
      }
      if (htmlContent !== undefined) chapter.htmlContent = htmlContent;
      if (summary !== undefined) chapter.summary = summary;
      if (status) chapter.status = status;
      if (isPaid !== undefined) chapter.isPaid = isPaid;
      if (price !== undefined) chapter.price = price;
      chapter.editedAt = chapter.editedAt || 0;
      chapter.editedAt++;
      chapter.lastEditedAt = new Date();

      await chapter.save({ session });

      if (content !== undefined) {
        const wordDiff = chapter.wordCount - oldWordCount;
        const timeDiff = chapter.readingTime - oldReadingTime;

        if (wordDiff !== 0 || timeDiff !== 0) {
          await Post.findByIdAndUpdate(
            chapter.postId,
            {
              $inc: {
                totalWordCount: wordDiff,
                totalReadingTime: timeDiff
              }
            },
            { session }
          );
        }
      }

      if (status && status !== oldStatus) {
        if (status === 'published' && oldStatus !== 'published') {
          await Post.findByIdAndUpdate(
            chapter.postId,
            { $inc: { publishedChapters: 1 } },
            { session }
          );
        } else if (oldStatus === 'published' && status !== 'published') {
          await Post.findByIdAndUpdate(
            chapter.postId,
            { $inc: { publishedChapters: -1 } },
            { session }
          );
        }
      }

      res.status(200).json({
        message: '章节更新成功',
        chapter: {
          _id: chapter._id,
          title: chapter.title,
          status: chapter.status,
          wordCount: chapter.wordCount,
          readingTime: chapter.readingTime,
          updatedAt: chapter.updatedAt
        }
      });
    });
  } catch (error) {
    console.error('更新章节错误:', error);
    res.status(500).json({ message: '更新章节失败' });
  } finally {
    await session.endSession();
  }
};

const deleteChapter = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { chapterId } = req.params;
      const userId = req.user._id;

      const chapter = await Chapter.findById(chapterId).session(session);

      if (!chapter) {
        return res.status(404).json({ message: '章节不存在' });
      }

      if (chapter.status === 'deleted') {
        return res.status(400).json({ message: '章节已删除' });
      }

      if (chapter.authorId.toString() !== userId.toString() &&
          req.user.role !== 'admin') {
        return res.status(403).json({ message: '无权删除此章节' });
      }

      chapter.status = 'deleted';
      await chapter.save({ session });

      const updates = {
        $inc: {
          totalChapters: -1,
          totalWordCount: -chapter.wordCount,
          totalReadingTime: -chapter.readingTime
        }
      };

      if (chapter.status === 'published') {
        updates.$inc.publishedChapters = -1;
      }

      await Post.findByIdAndUpdate(
        chapter.postId,
        updates,
        { session }
      );

      await ChapterProgress.deleteMany(
        { chapterId },
        { session }
      );

      await ChapterNote.deleteMany(
        { chapterId },
        { session }
      );

      res.status(200).json({
        message: '章节删除成功'
      });
    });
  } catch (error) {
    console.error('删除章节错误:', error);
    res.status(500).json({ message: '删除章节失败' });
  } finally {
    await session.endSession();
  }
};

const updateChapterProgress = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const { readPercentage, scrollPosition, readingTime } = req.body;
    const userId = req.user._id;

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || chapter.status === 'deleted') {
      return res.status(404).json({ message: '章节不存在' });
    }

    const progress = await ChapterProgress.findOneAndUpdate(
      { userId, postId: chapter.postId, chapterId },
      {
        $set: {
          readPercentage: readPercentage !== undefined ? Math.min(100, Math.max(0, readPercentage)) : undefined,
          scrollPosition: scrollPosition !== undefined ? scrollPosition : undefined,
          lastReadAt: new Date(),
          isRead: readPercentage >= 90
        },
        $inc: {
          totalReadingTime: readingTime || 0
        },
        $setOnInsert: {
          userId,
          postId: chapter.postId,
          chapterId,
          readCount: 1
        }
      },
      {
        upsert: true,
        new: true,
        runValidators: true
      }
    );

    res.status(200).json({
      message: '阅读进度更新成功',
      progress: {
        _id: progress._id,
        chapterId: progress.chapterId,
        readPercentage: progress.readPercentage,
        scrollPosition: progress.scrollPosition,
        isRead: progress.isRead,
        lastReadAt: progress.lastReadAt
      }
    });
  } catch (error) {
    console.error('更新阅读进度错误:', error);
    res.status(500).json({ message: '更新阅读进度失败' });
  }
};

const collectChapter = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const { readPercentage, scrollPosition } = req.body;
    const userId = req.user._id;

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || chapter.status === 'deleted') {
      return res.status(404).json({ message: '章节不存在' });
    }

    const progress = await ChapterProgress.findOne({
      userId,
      postId: chapter.postId,
      chapterId
    });

    if (progress && progress.isCollected) {
      await ChapterProgress.findOneAndUpdate(
        { userId, postId: chapter.postId, chapterId },
        {
          $set: { isCollected: false, collectedAt: null }
        }
      );

      await Chapter.findByIdAndUpdate(chapterId, {
        $inc: { collectsCount: -1 }
      });

      res.status(200).json({
        message: '已取消收藏章节',
        collected: false
      });
    } else {
      const now = new Date();
      const updateData = {
        $set: { isCollected: true, collectedAt: now, lastReadAt: now }
      };

      if (readPercentage !== undefined) {
        updateData.$set.readPercentage = Math.min(100, Math.max(0, readPercentage));
        updateData.$set.isRead = readPercentage >= 90;
      }
      if (scrollPosition !== undefined) {
        updateData.$set.scrollPosition = scrollPosition;
      }

      await ChapterProgress.findOneAndUpdate(
        { userId, postId: chapter.postId, chapterId },
        {
          ...updateData,
          $setOnInsert: {
            userId,
            postId: chapter.postId,
            chapterId,
            readCount: 1,
            totalReadingTime: 0,
            readPercentage: readPercentage !== undefined ? Math.min(100, Math.max(0, readPercentage)) : 0,
            scrollPosition: scrollPosition !== undefined ? scrollPosition : 0
          }
        },
        { upsert: true, new: true }
      );

      await Chapter.findByIdAndUpdate(chapterId, {
        $inc: { collectsCount: 1 }
      });

      res.status(200).json({
        message: '已收藏章节',
        collected: true,
        readPercentage: readPercentage || 0,
        scrollPosition: scrollPosition || 0
      });
    }
  } catch (error) {
    console.error('收藏章节错误:', error);
    res.status(500).json({ message: '收藏章节失败' });
  }
};

const getMyCollectedChapters = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const userId = req.user._id;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const total = await ChapterProgress.countDocuments({
      userId,
      isCollected: true
    });

    const collectedProgresses = await ChapterProgress.find({
      userId,
      isCollected: true
    })
      .sort({ collectedAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit);

    const chapterIds = collectedProgresses.map(p => p.chapterId);

    const chapters = await Chapter.find({
      _id: { $in: chapterIds },
      status: { $ne: 'deleted' }
    })
      .populate('authorId', 'username avatar')
      .populate('postId', '_id title isSerialized');

    const chapterMap = {};
    chapters.forEach(c => {
      chapterMap[c._id.toString()] = c;
    });

    const result = collectedProgresses
      .map(p => ({
        progress: p,
        chapter: chapterMap[p.chapterId.toString()]
      }))
      .filter(item => item.chapter);

    res.status(200).json({
      collectedChapters: result,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('获取收藏章节错误:', error);
    res.status(500).json({ message: '获取收藏章节失败' });
  }
};

const getChapterStats = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const userId = req.user._id;

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || chapter.status === 'deleted') {
      return res.status(404).json({ message: '章节不存在' });
    }

    if (chapter.authorId.toString() !== userId.toString() &&
        req.user.role !== 'admin' &&
        req.user.role !== 'moderator') {
      return res.status(403).json({ message: '无权查看此章节统计' });
    }

    const readProgresses = await ChapterProgress.find({ chapterId });

    const totalReaders = readProgresses.length;
    const readCount = readProgresses.filter(p => p.isRead || p.readPercentage >= 90).length;
    const inProgressCount = readProgresses.filter(p => !p.isRead && p.readPercentage > 0 && p.readPercentage < 90).length;
    const collectedCount = readProgresses.filter(p => p.isCollected).length;

    const dropoutReaders = readProgresses.filter(p => 
      p.readPercentage > 0 && p.readPercentage < 50 && !p.isRead
    ).length;
    
    const dropoutRate = totalReaders > 0 
      ? Math.round((dropoutReaders / totalReaders) * 100)
      : 0;

    const avgReadPercentage = totalReaders > 0
      ? Math.round(readProgresses.reduce((sum, p) => sum + p.readPercentage, 0) / totalReaders)
      : 0;

    const completedReaders = readProgresses.filter(p => p.totalReadingTime > 0);
    const avgReadingTime = completedReaders.length > 0
      ? Math.round(completedReaders.reduce((sum, p) => sum + p.totalReadingTime, 0) / completedReaders.length)
      : 0;

    const noteCount = await ChapterNote.countDocuments({ chapterId, status: 'active' });

    const readingTimeDistribution = {
      '0-10秒': 0,
      '11-30秒': 0,
      '31-60秒': 0,
      '1-5分钟': 0,
      '5分钟以上': 0
    };

    const readPercentageDistribution = {
      '0-25%': 0,
      '26-50%': 0,
      '51-75%': 0,
      '76-100%': 0
    };

    readProgresses.forEach(p => {
      if (p.totalReadingTime <= 10) readingTimeDistribution['0-10秒']++;
      else if (p.totalReadingTime <= 30) readingTimeDistribution['11-30秒']++;
      else if (p.totalReadingTime <= 60) readingTimeDistribution['31-60秒']++;
      else if (p.totalReadingTime <= 300) readingTimeDistribution['1-5分钟']++;
      else readingTimeDistribution['5分钟以上']++;

      if (p.readPercentage <= 25) readPercentageDistribution['0-25%']++;
      else if (p.readPercentage <= 50) readPercentageDistribution['26-50%']++;
      else if (p.readPercentage <= 75) readPercentageDistribution['51-75%']++;
      else readPercentageDistribution['76-100%']++;
    });

    res.status(200).json({
      chapter: {
        _id: chapter._id,
        chapterNumber: chapter.chapterNumber,
        title: chapter.title,
        wordCount: chapter.wordCount,
        readingTime: chapter.readingTime
      },
      stats: {
        viewsCount: chapter.viewsCount,
        uniqueViewsCount: chapter.uniqueViewsCount,
        totalReaders,
        readsCount: readCount,
        inProgressCount,
        collectedCount,
        noteCount,
        avgReadPercentage,
        avgReadingTime,
        dropoutRate,
        dropoutReaders,
        completionRate: totalReaders > 0 ? Math.round((readCount / totalReaders) * 100) : 0,
        commentsCount: chapter.commentsCount,
        likesCount: chapter.likesCount
      },
      distributions: {
        readingTimeDistribution,
        readPercentageDistribution
      }
    });
  } catch (error) {
    console.error('获取章节统计错误:', error);
    res.status(500).json({ message: '获取章节统计失败' });
  }
};

const startReadingSession = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const { sessionId } = req.body;
    const userId = req.user._id;

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || chapter.status === 'deleted') {
      return res.status(404).json({ message: '章节不存在' });
    }

    const now = new Date();
    const newSessionId = sessionId || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const progress = await ChapterProgress.findOneAndUpdate(
      { userId, postId: chapter.postId, chapterId },
      {
        $set: {
          heartbeatSessionId: newSessionId,
          sessionStartAt: now,
          lastHeartbeatAt: now,
          sessionReadingTime: 0,
          lastReadAt: now
        },
        $setOnInsert: {
          userId,
          postId: chapter.postId,
          chapterId,
          readCount: 1,
          totalReadingTime: 0,
          readPercentage: 0,
          scrollPosition: 0
        }
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      message: '阅读会话已开始',
      sessionId: newSessionId,
      sessionStartAt: now,
      progress: {
        readPercentage: progress.readPercentage,
        scrollPosition: progress.scrollPosition
      }
    });
  } catch (error) {
    console.error('开始阅读会话错误:', error);
    res.status(500).json({ message: '开始阅读会话失败' });
  }
};

const readingHeartbeat = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const { sessionId, readPercentage, scrollPosition, intervalMs } = req.body;
    const userId = req.user._id;

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || chapter.status === 'deleted') {
      return res.status(404).json({ message: '章节不存在' });
    }

    const now = new Date();
    const defaultInterval = intervalMs || 10000;

    const progress = await ChapterProgress.findOne({
      userId,
      postId: chapter.postId,
      chapterId
    });

    if (!progress) {
      return res.status(400).json({ message: '请先开始阅读会话' });
    }

    let timeToAdd = defaultInterval;
    if (progress.lastHeartbeatAt) {
      const elapsedMs = now.getTime() - progress.lastHeartbeatAt.getTime();
      const maxAllowedMs = defaultInterval * 3;
      timeToAdd = Math.min(elapsedMs, maxAllowedMs);
    }

    const updateData = {
      $set: {
        lastHeartbeatAt: now,
        lastReadAt: now
      },
      $inc: {
        totalReadingTime: Math.round(timeToAdd / 1000),
        sessionReadingTime: Math.round(timeToAdd / 1000)
      }
    };

    if (readPercentage !== undefined) {
      updateData.$set.readPercentage = Math.min(100, Math.max(0, readPercentage));
      updateData.$set.isRead = readPercentage >= 90;
    }
    if (scrollPosition !== undefined) {
      updateData.$set.scrollPosition = scrollPosition;
    }
    if (sessionId) {
      updateData.$set.heartbeatSessionId = sessionId;
    }

    const updatedProgress = await ChapterProgress.findOneAndUpdate(
      { userId, postId: chapter.postId, chapterId },
      updateData,
      { new: true }
    );

    res.status(200).json({
      message: '心跳已记录',
      addedSeconds: Math.round(timeToAdd / 1000),
      progress: {
        readPercentage: updatedProgress.readPercentage,
        scrollPosition: updatedProgress.scrollPosition,
        totalReadingTime: updatedProgress.totalReadingTime,
        isRead: updatedProgress.isRead
      }
    });
  } catch (error) {
    console.error('阅读心跳错误:', error);
    res.status(500).json({ message: '心跳处理失败' });
  }
};

const endReadingSession = async (req, res) => {
  try {
    const { chapterId } = req.params;
    const { readPercentage, scrollPosition } = req.body;
    const userId = req.user._id;

    const chapter = await Chapter.findById(chapterId);

    if (!chapter || chapter.status === 'deleted') {
      return res.status(404).json({ message: '章节不存在' });
    }

    const progress = await ChapterProgress.findOne({
      userId,
      postId: chapter.postId,
      chapterId
    });

    if (!progress) {
      return res.status(200).json({
        message: '无活跃会话',
        sessionEnded: false
      });
    }

    const updateData = {
      $set: {
        heartbeatSessionId: null,
        sessionStartAt: null,
        lastHeartbeatAt: null
      }
    };

    if (readPercentage !== undefined) {
      updateData.$set.readPercentage = Math.min(100, Math.max(0, readPercentage));
      updateData.$set.isRead = readPercentage >= 90;
    }
    if (scrollPosition !== undefined) {
      updateData.$set.scrollPosition = scrollPosition;
    }

    const updatedProgress = await ChapterProgress.findOneAndUpdate(
      { userId, postId: chapter.postId, chapterId },
      updateData,
      { new: true }
    );

    res.status(200).json({
      message: '阅读会话已结束',
      sessionEnded: true,
      totalReadingTime: updatedProgress.totalReadingTime,
      readPercentage: updatedProgress.readPercentage,
      isRead: updatedProgress.isRead
    });
  } catch (error) {
    console.error('结束阅读会话错误:', error);
    res.status(500).json({ message: '结束阅读会话失败' });
  }
};

module.exports = {
  createChapter,
  getChapterById,
  getPostChapters,
  updateChapter,
  deleteChapter,
  updateChapterProgress,
  collectChapter,
  getMyCollectedChapters,
  getChapterStats,
  startReadingSession,
  readingHeartbeat,
  endReadingSession
};
