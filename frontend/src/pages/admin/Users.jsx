import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { userApi } from '../../services';
import Avatar from '../../components/common/Avatar';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import Loading from '../../components/common/Loading';
import Pagination from '../../components/common/Pagination';
import Alert from '../../components/common/Alert';
import { Search, User, Shield, Ban, Check, MoreHorizontal } from 'lucide-react';
import { getRoleBadgeClass, getRoleName, getStatusBadgeClass, getStatusName, formatDate } from '../../utils';

const AdminUsers = () => {
  const { user: currentUser } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [alert, setAlert] = useState(null);

  const isAdmin = currentUser?.role === 'admin';

  const roleOptions = [
    { value: '', label: '全部角色' },
    { value: 'user', label: '普通用户' },
    { value: 'moderator', label: '版主' },
    { value: 'admin', label: '管理员' }
  ];

  const statusOptions = [
    { value: '', label: '全部状态' },
    { value: 'active', label: '正常' },
    { value: 'banned', label: '已封禁' },
    { value: 'pending', label: '待审核' }
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchDebounced(searchKeyword);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const params = {
          page: pagination.page,
          limit: pagination.limit
        };
        if (searchDebounced) params.keyword = searchDebounced;
        if (filterRole) params.role = filterRole;
        if (filterStatus) params.status = filterStatus;

        const response = await userApi.getAllUsers(params);
        setUsers(response.data.users);
        setPagination(response.data.pagination);
      } catch (error) {
        console.error('获取用户列表失败:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [pagination.page, pagination.limit, searchDebounced, filterRole, filterStatus]);

  const handleUpdateRole = async (userId, newRole) => {
    if (!confirm(`确定要将该用户的角色更改为 ${getRoleName(newRole)} 吗？`)) return;

    setActionLoading({ type: 'role', userId });
    try {
      await userApi.updateRole(userId, { role: newRole });
      setUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, role: newRole } : u
      ));
      setAlert({ type: 'success', message: '角色更新成功' });
    } catch (error) {
      console.error('更新角色失败:', error);
      setAlert({ type: 'error', message: error.response?.data?.message || '更新失败' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleBanUser = async (userId, currentStatus) => {
    const action = currentStatus === 'active' ? '封禁' : '解封';
    if (!confirm(`确定要${action}该用户吗？`)) return;

    setActionLoading({ type: 'ban', userId });
    try {
      await userApi.banUser(userId);
      setUsers(prev => prev.map(u =>
        u._id === userId
          ? { ...u, status: u.status === 'active' ? 'banned' : 'active' }
          : u
      ));
      setAlert({ type: 'success', message: `用户已${action}` });
    } catch (error) {
      console.error('操作失败:', error);
      setAlert({ type: 'error', message: error.response?.data?.message || '操作失败' });
    } finally {
      setActionLoading(null);
    }
  };

  const handlePageChange = (page) => {
    setPagination(prev => ({ ...prev, page }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">用户管理</h1>
          <p className="text-gray-500 mt-1">管理论坛的所有用户</p>
        </div>
      </div>

      {alert && (
        <Alert
          type={alert.type}
          message={alert.message}
          onClose={() => setAlert(null)}
        />
      )}

      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="搜索用户名或邮箱..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>
          <Select
            value={filterRole}
            onChange={(e) => {
              setFilterRole(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            options={roleOptions}
            className="w-40"
          />
          <Select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            options={statusOptions}
            className="w-40"
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-8">
            <Loading text="加载用户列表..." />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      用户
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      角色
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      状态
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      帖子/评论
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      注册时间
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {users.map((user) => (
                    <tr key={user._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <Link to={`/user/${user._id}`}>
                            <Avatar
                              src={user.avatar}
                              fallback={user.username}
                              size="md"
                            />
                          </Link>
                          <div>
                            <Link
                              to={`/user/${user._id}`}
                              className="font-medium text-gray-900 hover:text-primary-600"
                            >
                              {user.username}
                            </Link>
                            <p className="text-sm text-gray-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge className={getRoleBadgeClass(user.role)}>
                          {getRoleName(user.role)}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge className={getStatusBadgeClass(user.status)}>
                          {getStatusName(user.status)}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {user.postsCount} / {user.commentsCount}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          {isAdmin && user.role !== 'admin' && (
                            <select
                              value={user.role}
                              onChange={(e) => handleUpdateRole(user._id, e.target.value)}
                              disabled={actionLoading?.type === 'role' && actionLoading?.userId === user._id}
                              className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
                            >
                              <option value="user">普通用户</option>
                              <option value="moderator">版主</option>
                              {currentUser?.role === 'admin' && (
                                <option value="admin">管理员</option>
                              )}
                            </select>
                          )}
                          
                          <Button
                            variant={user.status === 'active' ? 'danger' : 'primary'}
                            size="sm"
                            onClick={() => handleBanUser(user._id, user.status)}
                            isLoading={actionLoading?.type === 'ban' && actionLoading?.userId === user._id}
                            disabled={user.role === 'admin' && currentUser?.role !== 'admin'}
                          >
                            {user.status === 'active' ? (
                              <>
                                <Ban className="w-3 h-3 mr-1" />
                                封禁
                              </>
                            ) : (
                              <>
                                <Check className="w-3 h-3 mr-1" />
                                解封
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {users.length === 0 && (
              <div className="p-8 text-center">
                <User className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">暂无用户</p>
              </div>
            )}
          </>
        )}

        {pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200">
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.pages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminUsers;
