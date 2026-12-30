import { NavLink, Outlet } from 'react-router-dom';
import { ClipboardList, GraduationCap, ShieldCheck } from 'lucide-react';
import { cn } from '@client/src/lib/utils';

const navItems = [
  { to: '/', label: '成绩查询', icon: GraduationCap, end: true },
  { to: '/admin/login', label: '老师后台', icon: ShieldCheck, end: false },
];

const Layout = () => {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <NavLink to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ClipboardList className="size-5" />
            </span>
            <span className="hidden text-base font-bold tracking-tight text-foreground sm:inline">
              班级管理系统
            </span>
            <span className="text-base font-bold tracking-tight text-foreground sm:hidden">
              班级
            </span>
          </NavLink>
          <nav className="flex items-center gap-1 rounded-full border border-border bg-muted/60 p-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors sm:px-4',
                    isActive
                      ? 'bg-card text-primary shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )
                }
              >
                <item.icon className="size-4" />
                <span className="whitespace-nowrap">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-5xl px-4 pb-8 text-center text-xs text-muted-foreground sm:px-6">
        成绩查询与问卷填写无需登录，输入正确信息即可使用
      </footer>
    </div>
  );
};

export default Layout;
