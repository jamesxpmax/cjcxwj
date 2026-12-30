import { useEffect, useState, type FC } from 'react';
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { adminApi } from '@client/src/api/classroom';
import { clearAdminToken, getAdminToken } from '@client/src/utils/admin-auth';
import { cn } from '@/lib/utils';

interface AdminNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const NAV_ITEMS: AdminNavItem[] = [
  { to: '/admin/dashboard', label: '首页', icon: LayoutDashboard },
  { to: '/admin/exams', label: '成绩管理', icon: FileSpreadsheet },
  { to: '/admin/surveys', label: '问卷管理', icon: ClipboardList },
  { to: '/admin/settings', label: '设置', icon: Settings },
];

const AdminLayoutSkeleton: FC = () => (
  <div className="flex min-h-screen bg-background">
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-4 bg-sidebar p-4 lg:flex">
      <div className="flex items-center gap-3 px-2 py-2">
        <Skeleton className="size-9 rounded-lg bg-sidebar-accent" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-24 bg-sidebar-accent" />
          <Skeleton className="h-3 w-12 bg-sidebar-accent" />
        </div>
      </div>
      <div className="space-y-2">
        {[0, 1, 2, 3].map((item: number) => (
          <Skeleton key={item} className="h-10 w-full rounded-lg bg-sidebar-accent" />
        ))}
      </div>
    </aside>
    <div className="flex min-w-0 flex-1 flex-col">
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item: number) => (
            <Skeleton key={item} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </main>
    </div>
  </div>
);

const renderNavLink = (item: AdminNavItem, variant: 'sidebar' | 'mobile') => {
  const Icon = item.icon;
  return (
    <NavLink
      key={item.to}
      to={item.to}
      className={({ isActive }: { isActive: boolean }) =>
        cn(
          'relative flex items-center gap-3 rounded-lg text-sm font-medium transition-colors',
          variant === 'sidebar' ? 'px-3 py-2.5' : 'shrink-0 whitespace-nowrap px-3 py-1.5',
          isActive
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
        )
      }
    >
      {({ isActive }: { isActive: boolean }) => (
        <>
          {isActive && variant === 'sidebar' ? (
            <span className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-full bg-sidebar-primary" />
          ) : null}
          <Icon className="size-4 shrink-0" />
          <span>{item.label}</span>
        </>
      )}
    </NavLink>
  );
};

const AdminLayout: FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [token] = useState<string | null>(() => getAdminToken());

  const sessionQuery = useQuery({
    queryKey: ['admin-session'],
    queryFn: adminApi.checkSession,
    retry: false,
    enabled: Boolean(token),
  });

  useEffect(() => {
    if (sessionQuery.isError) clearAdminToken();
  }, [sessionQuery.isError]);

  const handleLogout = () => {
    clearAdminToken();
    queryClient.removeQueries({ queryKey: ['admin-session'] });
    navigate('/admin/login', { replace: true });
  };

  if (!token) return <Navigate to="/admin/login" replace />;
  if (sessionQuery.isLoading) return <AdminLayoutSkeleton />;
  if (sessionQuery.isError) return <Navigate to="/admin/login" replace />;

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <GraduationCap className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">班级管理系统</div>
            <div className="text-xs text-sidebar-foreground/60">老师后台</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {NAV_ITEMS.map((item: AdminNavItem) => renderNavLink(item, 'sidebar'))}
        </nav>

        <div className="space-y-1 border-t border-sidebar-border px-3 py-3">
          <Button
            asChild
            variant="ghost"
            className="h-auto w-full justify-start gap-3 px-3 py-2.5 font-normal text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
          >
            <Link to="/">
              <ExternalLink />
              查看学生页
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={handleLogout}
            className="h-auto w-full justify-start gap-3 px-3 py-2.5 font-normal text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
          >
            <LogOut />
            退出登录
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 bg-sidebar text-sidebar-foreground lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <GraduationCap className="size-4" />
              </div>
              <span className="truncate text-sm font-semibold">班级管理系统</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="退出登录"
              onClick={handleLogout}
              className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <LogOut />
            </Button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
            {NAV_ITEMS.map((item: AdminNavItem) => renderNavLink(item, 'mobile'))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
