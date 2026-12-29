'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Car,
  ClipboardList,
  CreditCard,
  History,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  Settings,
  User,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandMark } from './brand-mark';
import { RoleBadge } from './role-badge';

export type PortalRole = 'CUSTOMER' | 'MECHANIC' | 'ADMIN';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const ROLE_NAV_ITEMS: Record<PortalRole, NavItem[]> = {
  CUSTOMER: [
    { label: 'Dashboard', href: '/customer', icon: LayoutGrid },
    { label: 'My Vehicles', href: '/customer/vehicles', icon: Car },
    { label: 'Request Service', href: '/customer/request-service', icon: ClipboardList },
    { label: 'Service Details', href: '/customer/service-details', icon: History },
    { label: 'Invoices & Payments', href: '/customer/invoices', icon: CreditCard },
    { label: 'My Account', href: '/customer/account', icon: User },
  ],
  MECHANIC: [
    { label: 'Dashboard', href: '/mechanic', icon: ClipboardList },
    { label: 'My Account', href: '/mechanic/account', icon: User },
  ],
  ADMIN: [
    { label: 'Dashboard', href: '/admin', icon: LayoutGrid },
    { label: 'Customers & Vendors', href: '/admin/customers', icon: Users },
    { label: 'Vehicles', href: '/admin/vehicles', icon: Car },
    { label: 'Mechanics', href: '/admin/mechanics', icon: Wrench },
    { label: 'Service Requests', href: '/admin/service-requests', icon: ClipboardList },
    { label: 'Inventory', href: '/admin/inventory', icon: Package },
    { label: 'Payments', href: '/admin/payments', icon: CreditCard },
    { label: 'Settings', href: '/admin/settings', icon: Settings },
  ],
};

export interface AppShellUser {
  fullName: string;
  email: string;
  role: string;
  code: string;
}

export interface AppShellProps {
  children: React.ReactNode;
  user: AppShellUser;
  onSignOut: () => void;
  /** Optional header action (e.g. the notifications bell) composed by the portal layout. */
  headerActions?: React.ReactNode;
}

function resolveRole(role: string): PortalRole {
  return role === 'ADMIN' || role === 'MECHANIC' ? role : 'CUSTOMER';
}

function isActivePath(pathname: string, href: string, role: PortalRole): boolean {
  const root = `/${role.toLowerCase()}`;
  if (href === root) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface SidebarNavProps {
  items: NavItem[];
  pathname: string;
  role: PortalRole;
  variant: 'light' | 'brand';
  onNavigate?: () => void;
}

function SidebarNav({ items, pathname, role, variant, onNavigate }: SidebarNavProps) {
  const isBrand = variant === 'brand';

  return (
    <nav
      className={cn('space-y-1 overflow-y-auto', isBrand ? 'px-3 pb-2 pt-3' : 'flex-1 px-4 py-5')}
    >
      {items.map((item) => {
        const active = isActivePath(pathname, item.href, role);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-[44px] items-center gap-3 rounded-[10px] px-4 py-2.5 text-sm font-medium transition-colors lg:text-[15px]',
              isBrand
                ? active
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-primary-foreground/90 hover:bg-white/10 hover:text-white'
                : active
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-foreground hover:bg-accent hover:text-primary'
            )}
          >
            <Icon
              strokeWidth={1.75}
              className={cn(
                'h-[18px] w-[18px] shrink-0',
                isBrand
                  ? active
                    ? 'text-primary'
                    : 'text-primary-foreground/80'
                  : active
                    ? 'text-primary-foreground'
                    : 'text-muted-foreground'
              )}
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
    >
      Skip to main content
    </a>
  );
}

function AdminShell({
  children,
  user,
  onSignOut,
  role,
  headerActions,
}: AppShellProps & { role: 'ADMIN' }) {
  const pathname = usePathname();
  const navItems = ROLE_NAV_ITEMS.ADMIN;
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  React.useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const activeItem = navItems.find((item) => isActivePath(pathname, item.href, 'ADMIN'));
  const headerTitle = activeItem
    ? activeItem.href === '/admin'
      ? 'Admin Dashboard'
      : activeItem.label
    : 'Admin';

  return (
    <div className="flex h-screen overflow-hidden bg-surface">
      <SkipLink />
      {sidebarOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-foreground/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col overflow-y-auto bg-primary text-primary-foreground shadow-sm transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <Link href="/admin" className="flex items-center gap-2.5 text-primary-foreground">
            <BrandMark className="h-10 w-10 rounded-[9px]" />
            <span className="text-[19px] font-extrabold uppercase leading-none tracking-[0.01em]">
              Garage Pro
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-primary-foreground/80 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <SidebarNav
          items={navItems}
          pathname={pathname}
          role={role}
          variant="brand"
          onNavigate={() => setSidebarOpen(false)}
        />

        <button
          type="button"
          onClick={onSignOut}
          className="mx-3 mb-4 mt-2 flex min-h-[44px] items-center gap-3 rounded-lg bg-white/10 px-4 py-2.5 text-left text-sm font-semibold text-white transition-colors hover:bg-white/20"
        >
          <LogOut strokeWidth={1.75} className="h-[18px] w-[18px] shrink-0" />
          Log Out
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-[68px] shrink-0 items-center gap-3 border-b border-border bg-background px-4 lg:h-[76px] lg:px-8">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground hover:bg-accent lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="truncate text-[19px] font-bold tracking-[-0.01em] text-foreground lg:text-[22px]">
            {headerTitle}
          </div>

          <div className="ml-auto flex items-center gap-3">
            {headerActions}
            <div className="text-right leading-tight">
              <div className="text-sm font-semibold text-foreground">{user.fullName}</div>
              <RoleBadge role={role} className="mt-1" />
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 overflow-y-auto bg-surface p-5 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function StaffShell({
  children,
  user,
  onSignOut,
  role,
  headerActions,
}: AppShellProps & { role: 'CUSTOMER' | 'MECHANIC' }) {
  const pathname = usePathname();
  const navItems = ROLE_NAV_ITEMS[role];
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  React.useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const rootHref = `/${role.toLowerCase()}`;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface">
      <SkipLink />
      <header className="flex h-[72px] shrink-0 items-center gap-3 bg-primary px-4 text-primary-foreground sm:px-6 lg:h-[104px] lg:px-8 xl:h-[112px] xl:px-11">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open sidebar"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-primary-foreground hover:bg-white/10 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link
          href={rootHref}
          className="flex min-w-0 items-center gap-3 text-primary-foreground lg:gap-4"
        >
          <BrandMark className="h-11 w-11 rounded-[10px] lg:h-[58px] lg:w-[58px] lg:rounded-[13px]" />
          <span className="truncate text-[19px] font-extrabold uppercase leading-none tracking-[0.01em] sm:text-xl lg:text-[26px] xl:text-[30px]">
            Garage Pro
          </span>
        </Link>

        <div className="ml-auto flex shrink-0 items-center gap-3 lg:gap-7">
          {headerActions}
          {role === 'MECHANIC' ? (
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-sm font-medium text-primary-foreground lg:text-[18px]">
                {user.fullName}
              </div>
              <span className="mt-1 inline-flex items-center rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-primary lg:text-xs">
                Mechanic
              </span>
            </div>
          ) : (
            <span className="hidden text-sm font-medium text-primary-foreground sm:block lg:text-[18px]">
              {user.fullName}
            </span>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-cream px-5 text-sm font-bold text-foreground shadow-sm transition-colors hover:bg-cream/90 lg:h-[46px] lg:px-6 lg:text-[17px]"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {sidebarOpen && (
          <div
            aria-hidden="true"
            className="fixed inset-0 z-30 bg-foreground/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-border/70 bg-background transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-4 lg:hidden">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-9 w-9 rounded-lg" />
              <span className="text-sm font-extrabold uppercase tracking-[0.01em] text-primary">
                Garage Pro
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="rounded-lg p-2 text-muted-foreground hover:bg-accent"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <SidebarNav
            items={navItems}
            pathname={pathname}
            role={role}
            variant="light"
            onNavigate={() => setSidebarOpen(false)}
          />
        </aside>

        <main id="main-content" className="flex-1 overflow-y-auto bg-surface p-5 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell(props: AppShellProps) {
  const role = resolveRole(props.user.role);

  if (role === 'ADMIN') {
    return <AdminShell {...props} role="ADMIN" />;
  }

  return <StaffShell {...props} role={role} />;
}
