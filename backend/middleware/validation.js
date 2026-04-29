const Joi = require('joi');

const validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map(detail => detail.message);
      return res.status(400).json({ message: '验证失败', errors });
    }
    next();
  };
};

const schemas = {
  register: Joi.object({
    username: Joi.string()
      .alphanum()
      .min(3)
      .max(20)
      .required()
      .messages({
        'string.alphanum': '用户名只能包含字母和数字',
        'string.min': '用户名至少3个字符',
        'string.max': '用户名最多20个字符',
        'any.required': '用户名不能为空'
      }),
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .required()
      .messages({
        'string.email': '请输入有效的邮箱地址',
        'any.required': '邮箱不能为空'
      }),
    phone: Joi.string()
      .pattern(/^1[3-9]\d{9}$/)
      .allow('')
      .messages({
        'string.pattern.base': '请输入有效的手机号'
      }),
    password: Joi.string()
      .min(6)
      .max(30)
      .required()
      .messages({
        'string.min': '密码至少6个字符',
        'string.max': '密码最多30个字符',
        'any.required': '密码不能为空'
      }),
    confirmPassword: Joi.string()
      .valid(Joi.ref('password'))
      .required()
      .messages({
        'any.only': '两次输入的密码不一致',
        'any.required': '请确认密码'
      })
  }),

  login: Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .required()
      .messages({
        'string.email': '请输入有效的邮箱地址',
        'any.required': '邮箱不能为空'
      }),
    password: Joi.string()
      .required()
      .messages({
        'any.required': '密码不能为空'
      })
  }),

  createPost: Joi.object({
    title: Joi.string()
      .min(5)
      .max(200)
      .required()
      .messages({
        'string.min': '标题至少5个字符',
        'string.max': '标题最多200个字符',
        'any.required': '标题不能为空'
      }),
    content: Joi.string()
      .min(10)
      .required()
      .messages({
        'string.min': '内容至少10个字符',
        'any.required': '内容不能为空'
      }),
    categoryId: Joi.string()
      .regex(/^[0-9a-fA-F]{24}$/)
      .required()
      .messages({
        'string.pattern.base': '无效的版块ID',
        'any.required': '请选择版块'
      }),
    tags: Joi.array()
      .items(Joi.string().max(20))
      .max(10),
    coverImage: Joi.string().allow(''),
    images: Joi.array().items(Joi.string()).max(20)
  }),

  createComment: Joi.object({
    content: Joi.string()
      .min(1)
      .max(2000)
      .required()
      .messages({
        'string.min': '评论内容不能为空',
        'string.max': '评论最多2000个字符',
        'any.required': '评论内容不能为空'
      }),
    postId: Joi.string()
      .regex(/^[0-9a-fA-F]{24}$/)
      .required()
      .messages({
        'string.pattern.base': '无效的帖子ID',
        'any.required': '请指定帖子'
      }),
    parentId: Joi.string()
      .regex(/^[0-9a-fA-F]{24}$/)
      .allow(''),
    replyToId: Joi.string()
      .regex(/^[0-9a-fA-F]{24}$/)
      .allow('')
  }),

  updateProfile: Joi.object({
    username: Joi.string()
      .alphanum()
      .min(3)
      .max(20),
    bio: Joi.string().max(200),
    avatar: Joi.string().allow(''),
    location: Joi.string().max(100)
  }),

  createCategory: Joi.object({
    name: Joi.string()
      .min(2)
      .max(50)
      .required()
      .messages({
        'string.min': '版块名称至少2个字符',
        'string.max': '版块名称最多50个字符',
        'any.required': '版块名称不能为空'
      }),
    slug: Joi.string()
      .lowercase()
      .pattern(/^[a-z0-9-]+$/)
      .required()
      .messages({
        'string.pattern.base': '版块别名只能包含小写字母、数字和连字符',
        'any.required': '版块别名不能为空'
      }),
    description: Joi.string().max(500),
    icon: Joi.string().allow(''),
    color: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).default('#3b82f6'),
    order: Joi.number().default(0)
  })
};

module.exports = {
  validate,
  schemas
};
