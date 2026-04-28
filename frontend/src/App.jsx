import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import Layout from './components/layout/Layout';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import PostDetail from './pages/PostDetail';
import CreatePost from './pages/CreatePost';
import EditPost from './pages/EditPost';
import CategoryPosts from './pages/CategoryPosts';
import UserProfile from './pages/UserProfile';
import Search from './pages/Search';
import AdminDashboard from './pages/admin/Dashboard';
import AdminUsers from './pages/admin/Users';
import AdminPosts from './pages/admin/Posts';
import AdminCategories from './pages/admin/Categories';
import AdminStats from './pages/admin/Stats';
import NotFound from './pages/NotFound';

function App() {
  const { user } = useAuthStore();

  const isAdmin = user?.role === 'admin';
  const isModerator = user?.role === 'moderator' || user?.role === 'admin';

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="post/:postId" element={<PostDetail />} />
        <Route path="create" element={<CreatePost />} />
        <Route path="edit/:postId" element={<EditPost />} />
        <Route path="category/:slug" element={<CategoryPosts />} />
        <Route path="user/:userId" element={<UserProfile />} />
        <Route path="search" element={<Search />} />
        
        <Route path="admin">
          <Route index element={isModerator ? <AdminDashboard /> : <Navigate to="/" replace />} />
          <Route path="dashboard" element={isModerator ? <AdminDashboard /> : <Navigate to="/" replace />} />
          <Route path="users" element={isModerator ? <AdminUsers /> : <Navigate to="/" replace />} />
          <Route path="posts" element={isModerator ? <AdminPosts /> : <Navigate to="/" replace />} />
          <Route path="categories" element={isAdmin ? <AdminCategories /> : <Navigate to="/" replace />} />
          <Route path="stats" element={isModerator ? <AdminStats /> : <Navigate to="/" replace />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default App;
