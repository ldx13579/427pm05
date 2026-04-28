import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { postApi, categoryApi } from '../services';
import React from 'react';
import 'easymde/dist/easymde.min.css';
import { ArrowLeft, Eye, Save, AlertCircle } from 'lucide-react';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import Select from '../components/common/Select';
import Textarea from '../components/common/Textarea';
import Alert from '../components/common/Alert';
import Badge from '../components/common/Badge';

const CreatePost = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    categoryId: '',
    tags: ''
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    const fetchCategories = async () => {
      try {
        const response = await categoryApi.getAll();
        setCategories(response.data.categories);
      } catch (error) {
        console.error('获取分类失败:', error);
      }
    };

    fetchCategories();
  }, [user, navigate]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = '请输入帖子标题';
    } else if (formData.title.length < 5) {
      newErrors.title = '标题至少5个字符';
    } else if (formData.title.length > 200) {
      newErrors.title = '标题最多200个字符';
    }

    if (!formData.content.trim()) {
      newErrors.content = '请输入帖子内容';
    } else if (formData.content.length < 10) {
      newErrors.content = '内容至少10个字符';
    }

    if (!formData.categoryId) {
      newErrors.categoryId = '请选择版块';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const tagsArray = formData.tags
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0 && tag.length <= 20)
        .slice(0, 10);

      const response = await postApi.create({
        title: formData.title,
        content: formData.content,
        categoryId: formData.categoryId,
        tags: tagsArray
      });

      navigate(`/post/${response.data.post._id}`);
    } catch (error) {
      console.error('发布帖子失败:', error);
      setErrors({
        submit: error.response?.data?.message || '发布失败，请稍后重试'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const categoryOptions = categories.map(cat => ({
    value: cat._id,
    label: cat.name
  }));

  const tagsArray = formData.tags
    .split(',')
    .map(tag => tag.trim())
    .filter(tag => tag.length > 0);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          返回
        </button>
      </div>

      <div className="card">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold text-gray-900">发布新帖子</h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview(!preview)}
                className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-colors ${
                  preview
                    ? 'bg-primary-50 text-primary-600'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Eye className="w-4 h-4" />
                预览
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {errors.submit && (
            <Alert
              type="error"
              message={errors.submit}
              className="mb-6"
            />
          )}

          <div className="space-y-6">
            <Input
              label="帖子标题"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="请输入帖子标题（5-200个字符）"
              error={errors.title}
              helperText={`${formData.title.length}/200`}
            />

            <Select
              label="选择版块"
              value={formData.categoryId}
              onChange={(e) => {
                handleChange({ target: { name: 'categoryId', value: e.target.value } });
              }}
              options={categoryOptions}
              placeholder="请选择版块"
              error={errors.categoryId}
            />

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  帖子内容
                </label>
                <span className="text-sm text-gray-400">
                  {formData.content.length} 字符
                </span>
              </div>
              {errors.content && (
                <p className="text-sm text-red-500 mb-1">{errors.content}</p>
              )}
              
              {preview ? (
                <div className="border border-gray-300 rounded-lg p-4 min-h-[300px] markdown-content bg-gray-50">
                  {formData.content ? (
                    <div dangerouslySetInnerHTML={{ __html: formData.content.replace(/\n/g, '<br/>') }} />
                  ) : (
                    <p className="text-gray-400">内容预览将显示在这里...</p>
                  )}
                </div>
              ) : (
                <Textarea
                  name="content"
                  value={formData.content}
                  onChange={handleChange}
                  placeholder="请输入帖子内容（支持 Markdown 语法）"
                  rows={15}
                  className={errors.content ? 'border-red-500' : ''}
                />
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                标签（可选，用逗号分隔，最多10个）
              </label>
              <Input
                name="tags"
                value={formData.tags}
                onChange={handleChange}
                placeholder="例如：React, JavaScript, 前端"
              />
              {tagsArray.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {tagsArray.map((tag, index) => (
                    <Badge key={index} variant="primary">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-gray-100">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate(-1)}
              disabled={submitting}
            >
              取消
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              disabled={submitting}
            >
              <Save className="w-4 h-4 mr-2" />
              发布帖子
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreatePost;
