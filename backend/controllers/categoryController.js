const { Category, Post } = require('../models');

const getCategories = async (req, res) => {
  try {
    const { includeInactive = 'false' } = req.query;

    const query = includeInactive === 'true' && req.user?.role === 'admin' 
      ? {} 
      : { isActive: true };

    const categories = await Category.find(query)
      .sort({ order: 1, createdAt: 1 });

    res.status(200).json({
      categories
    });
  } catch (error) {
    console.error('获取分类列表错误:', error);
    res.status(500).json({ message: '获取分类列表失败' });
  }
};

const getCategoryById = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await Category.findById(categoryId);

    if (!category) {
      return res.status(404).json({ message: '分类不存在' });
    }

    if (!category.isActive && req.user?.role !== 'admin') {
      return res.status(404).json({ message: '分类不存在' });
    }

    res.status(200).json({
      category
    });
  } catch (error) {
    console.error('获取分类详情错误:', error);
    res.status(500).json({ message: '获取分类详情失败' });
  }
};

const getCategoryBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    const category = await Category.findOne({ slug });

    if (!category) {
      return res.status(404).json({ message: '分类不存在' });
    }

    if (!category.isActive && req.user?.role !== 'admin') {
      return res.status(404).json({ message: '分类不存在' });
    }

    res.status(200).json({
      category
    });
  } catch (error) {
    console.error('获取分类详情错误:', error);
    res.status(500).json({ message: '获取分类详情失败' });
  }
};

const createCategory = async (req, res) => {
  try {
    const { name, slug, description, icon, color, order, parentId } = req.body;

    const existingCategory = await Category.findOne({
      $or: [{ name }, { slug }]
    });

    if (existingCategory) {
      if (existingCategory.name === name) {
        return res.status(400).json({ message: '分类名称已存在' });
      }
      if (existingCategory.slug === slug) {
        return res.status(400).json({ message: '分类别名已存在' });
      }
    }

    if (parentId) {
      const parentCategory = await Category.findById(parentId);
      if (!parentCategory) {
        return res.status(400).json({ message: '父分类不存在' });
      }
    }

    const category = await Category.create({
      name,
      slug,
      description: description || '',
      icon: icon || '',
      color: color || '#3b82f6',
      order: order || 0,
      parentId: parentId || null
    });

    res.status(201).json({
      message: '分类创建成功',
      category
    });
  } catch (error) {
    console.error('创建分类错误:', error);
    if (error.name === 'MongoServerError' && error.code === 11000) {
      return res.status(400).json({ message: '分类名称或别名已存在' });
    }
    res.status(500).json({ message: '创建分类失败' });
  }
};

const updateCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { name, slug, description, icon, color, order, parentId, isActive } = req.body;

    const category = await Category.findById(categoryId);

    if (!category) {
      return res.status(404).json({ message: '分类不存在' });
    }

    const existingCategory = await Category.findOne({
      $or: [
        { name, _id: { $ne: categoryId } },
        { slug, _id: { $ne: categoryId } }
      ]
    });

    if (existingCategory) {
      if (existingCategory.name === name) {
        return res.status(400).json({ message: '分类名称已存在' });
      }
      if (existingCategory.slug === slug) {
        return res.status(400).json({ message: '分类别名已存在' });
      }
    }

    if (parentId) {
      if (parentId === categoryId) {
        return res.status(400).json({ message: '不能将自己设为父分类' });
      }
      const parentCategory = await Category.findById(parentId);
      if (!parentCategory) {
        return res.status(400).json({ message: '父分类不存在' });
      }
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (slug !== undefined) updateData.slug = slug;
    if (description !== undefined) updateData.description = description;
    if (icon !== undefined) updateData.icon = icon;
    if (color !== undefined) updateData.color = color;
    if (order !== undefined) updateData.order = order;
    if (parentId !== undefined) updateData.parentId = parentId;
    if (isActive !== undefined) updateData.isActive = isActive;

    const updatedCategory = await Category.findByIdAndUpdate(
      categoryId,
      updateData,
      { new: true, runValidators: true }
    );

    res.status(200).json({
      message: '分类更新成功',
      category: updatedCategory
    });
  } catch (error) {
    console.error('更新分类错误:', error);
    res.status(500).json({ message: '更新分类失败' });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await Category.findById(categoryId);

    if (!category) {
      return res.status(404).json({ message: '分类不存在' });
    }

    const postsCount = await Post.countDocuments({ categoryId });
    if (postsCount > 0) {
      return res.status(400).json({ 
        message: '该分类下还有帖子，请先移动或删除这些帖子' 
      });
    }

    const childCategories = await Category.countDocuments({ parentId: categoryId });
    if (childCategories > 0) {
      return res.status(400).json({ 
        message: '该分类下还有子分类，请先处理这些子分类' 
      });
    }

    await Category.findByIdAndDelete(categoryId);

    res.status(200).json({
      message: '分类删除成功'
    });
  } catch (error) {
    console.error('删除分类错误:', error);
    res.status(500).json({ message: '删除分类失败' });
  }
};

const getCategoryStats = async (req, res) => {
  try {
    const categories = await Category.aggregate([
      {
        $match: { isActive: true }
      },
      {
        $lookup: {
          from: 'posts',
          localField: '_id',
          foreignField: 'categoryId',
          as: 'posts'
        }
      },
      {
        $project: {
          name: 1,
          slug: 1,
          icon: 1,
          color: 1,
          description: 1,
          postsCount: { $size: '$posts' }
        }
      },
      {
        $sort: { postsCount: -1 }
      }
    ]);

    res.status(200).json({
      categories
    });
  } catch (error) {
    console.error('获取分类统计错误:', error);
    res.status(500).json({ message: '获取分类统计失败' });
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryStats
};
