'use client';

import * as React from 'react';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, DataTableProps } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FilterTabs } from '@/components/shared/filter-tabs';
import { MoneyText } from '@/components/shared/money-text';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { PhoneInput } from '@/components/shared/phone-input';
import { RoleBadge } from '@/components/shared/role-badge';
import { Skeleton, SkeletonLine } from '@/components/shared/skeletons';
import { StatCard } from '@/components/shared/stat-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { BsDate } from '@/components/shared/bs-date';
import { SearchInput } from '@/components/shared/search-input';
import { UserMenu } from '@/components/shared/user-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Toaster } from '@/components/ui/toaster';
import { useToast } from '@/hooks/use-toast';
import { ImageUpload } from '@/components/shared/image-upload';
import { FormField } from '@/components/shared/form-field';
import { BrandMark } from '@/components/shared/brand-mark';
import { AuthAlert } from '@/components/shared/auth-alert';
import { PasswordInput } from '@/components/shared/password-input';
import { Car, ClipboardList, Users, Wrench } from 'lucide-react';

const COLOR_TOKENS = [
  { name: 'brand', className: 'bg-brand' },
  { name: 'brand-auth', className: 'bg-brand-auth' },
  { name: 'brand-soft', className: 'bg-brand-soft' },
  { name: 'surface', className: 'bg-surface' },
  { name: 'cream', className: 'bg-cream' },
  { name: 'table-head', className: 'bg-table-head' },
  { name: 'info', className: 'bg-info' },
  { name: 'info-soft', className: 'bg-info-soft' },
  { name: 'success', className: 'bg-success' },
  { name: 'success-soft', className: 'bg-success-soft' },
  { name: 'warning', className: 'bg-warning' },
  { name: 'warning-soft', className: 'bg-warning-soft' },
  { name: 'danger-soft', className: 'bg-danger-soft' },
];

export default function KitchenSinkPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const { toast } = useToast();

  const columns: DataTableProps<Record<string, unknown>>['columns'] = [
    { key: 'code', header: 'Code' },
    {
      key: 'status',
      header: 'Status',
      render: (value: unknown) => <StatusBadge status={String(value)} />,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (value: unknown) => <MoneyText amount={String(value)} plain />,
    },
    { key: 'date', header: 'Date', render: (value: unknown) => <BsDate date={String(value)} /> },
  ];

  const data = [
    { code: 'SRQ-0001', status: 'APPROVED', amount: '4850', date: '2024-06-15' },
    { code: 'SRQ-0002', status: 'IN_PROGRESS', amount: '12000', date: '2024-06-16' },
    { code: 'SRQ-0003', status: 'COMPLETED', amount: '8500', date: '2024-06-17' },
  ];

  const user = {
    fullName: 'Demo User',
    email: 'demo@example.com',
    role: 'ADMIN',
    code: 'USR-0001',
  };

  return (
    <div className="min-h-screen space-y-8 bg-surface p-8">
      <Toaster />

      <PageHeader
        title="Kitchen Sink"
        description="Component showcase — all shared components in every state"
        action={
          <Button
            onClick={() => toast({ title: 'Toast', description: 'This is a toast notification' })}
          >
            Show Toast
          </Button>
        }
      />

      {/* Design tokens */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">Design Tokens</h2>
        <div className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-4">
            <BrandMark />
            <div>
              <p className="text-xl font-bold tracking-tight">Plus Jakarta Sans</p>
              <p className="text-sm text-muted-foreground">
                UI typography — headings, body, controls
              </p>
            </div>
            <div className="ml-auto text-right">
              <p className="font-mono text-sm font-semibold uppercase tracking-wider">
                JETBRAINS MONO
              </p>
              <p className="text-sm text-muted-foreground">IDs, amounts, table headers</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {COLOR_TOKENS.map((token) => (
              <div key={token.name} className="overflow-hidden rounded-lg border border-border">
                <div className={`h-12 ${token.className}`} />
                <div className="bg-background px-2 py-1.5 font-mono text-[11px] text-muted-foreground">
                  {token.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Buttons */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Buttons</h2>
        <div className="flex gap-2">
          <Button>Default</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
      </section>

      {/* Status Badges */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Status Badges</h2>
        <div className="flex gap-2 flex-wrap">
          <StatusBadge status="PENDING" />
          <StatusBadge status="APPROVED" />
          <StatusBadge status="IN_PROGRESS" />
          <StatusBadge status="COMPLETED" />
          <StatusBadge status="CANCELLED" />
          <StatusBadge status="DRAFT" />
          <StatusBadge status="ISSUED" />
          <StatusBadge status="PAID" />
          <StatusBadge status="DISPUTED" />
          <StatusBadge status="VOID" />
          <StatusBadge status="ACTIVE" />
          <StatusBadge status="SUSPENDED" />
          <StatusBadge status="IN_STOCK" />
          <StatusBadge status="LOW_STOCK" />
          <StatusBadge status="OUT_OF_STOCK" />
          <StatusBadge status="ON_DUTY" />
          <StatusBadge status="BUSY" />
          <StatusBadge status="AVAILABLE" />
          <StatusBadge status="OFF_DUTY" />
        </div>
      </section>

      {/* Role Badges */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Role Badges</h2>
        <div className="flex gap-2">
          <RoleBadge role="CUSTOMER" />
          <RoleBadge role="MECHANIC" />
          <RoleBadge role="ADMIN" />
        </div>
      </section>

      {/* Money */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Money</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <MoneyText amount="4850.00" />
          <MoneyText amount="4850.50" />
          <MoneyText amount="0" />
          <MoneyText amount="1234567.89" />
        </div>
      </section>

      {/* Dates */}
      <section>
        <h2 className="text-lg font-semibold mb-4">BS Dates</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <BsDate date="2024-06-15" />
          <BsDate date="2024-01-01" />
          <BsDate date={null} />
          <BsDate date="invalid" />
        </div>
      </section>

      {/* Stat Cards */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Stat Cards</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <StatCard
            title="Total Requests"
            value="142"
            subtitle="This month"
            icon={<ClipboardList />}
            iconTone="info"
          />
          <StatCard
            title="Total Spent"
            value="48500"
            valueFormat="money"
            subtitle="NPR this fiscal year"
            icon={<Car />}
            iconTone="success"
          />
          <StatCard
            title="Pending Balance"
            value="12000"
            valueFormat="money"
            subtitle="Unpaid invoices"
            icon={<Wrench />}
            iconTone="warning"
          />
          <StatCard
            title="Active Mechanics"
            value="5"
            subtitle="3 on duty"
            icon={<Users />}
            iconTone="brand"
            trend={{ value: '+2 from last week', up: true }}
          />
        </div>
      </section>

      {/* Forms */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Form Fields</h2>
        <div className="max-w-md space-y-4">
          <FormField label="Full Name" required hint="Enter your full name">
            <Input placeholder="John Doe" defaultValue="John Doe" />
          </FormField>
          <FormField label="Email" required>
            <Input type="email" placeholder="you@example.com" defaultValue="john@example.com" />
          </FormField>
          <PhoneInput label="Phone (+977)" required value="9812345678" onChange={() => {}} />
          <FormField label="Specialization" hint="Optional">
            <Input placeholder="e.g. Engine, Electrical" />
          </FormField>
          <ImageUpload
            label="Vehicle Photo (Optional)"
            helperText="PNG, JPG or WEBP up to 5MB (shows on vehicle card)"
            onChange={() => {}}
          />
        </div>
      </section>

      {/* Auth components */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Auth Alert &amp; Password Input</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <AuthAlert tone="error">Invalid email or password.</AuthAlert>
            <AuthAlert tone="warning">Your account is pending approval.</AuthAlert>
            <AuthAlert tone="success">Your password has been updated.</AuthAlert>
            <AuthAlert tone="info" title="Heads up">
              Complete your profile to continue.
            </AuthAlert>
          </div>
          <div className="max-w-sm space-y-2">
            <FormField label="Password" required>
              <PasswordInput placeholder="Enter your password" />
            </FormField>
          </div>
        </div>
      </section>

      {/* Search Input */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Search Input</h2>
        <div className="max-w-xs">
          <SearchInput value="" onChange={() => {}} placeholder="Search..." />
        </div>
      </section>

      {/* Filter Tabs */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Filter Tabs</h2>
        <div className="flex flex-wrap items-start gap-4">
          <FilterTabs
            tabs={[
              { value: 'all', label: 'All', count: 10 },
              { value: 'pending', label: 'Pending', count: 3 },
              { value: 'approved', label: 'Approved', count: 5 },
              { value: 'completed', label: 'Completed', count: 2 },
            ]}
            active="all"
            onChange={() => {}}
          />
          <FilterTabs
            variant="segmented"
            tabs={[
              { value: 'all', label: 'All', count: 10 },
              { value: 'pending', label: 'Pending', count: 3 },
              { value: 'approved', label: 'Approved', count: 5 },
              { value: 'completed', label: 'Completed', count: 2 },
            ]}
            active="pending"
            onChange={() => {}}
          />
        </div>
      </section>

      {/* Data Table */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Data Table</h2>
        <DataTable
          columns={columns}
          data={data as unknown as Record<string, unknown>[]}
          rowKey={(row) => String(row['code'])}
          footer={
            <Pagination page={1} pageSize={10} total={142} onPageChange={() => {}} embedded />
          }
        />
      </section>

      {/* Empty & Error States */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Empty & Error States</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <EmptyState
            title="No records found"
            description="There are no service requests at the moment."
          />
          <ErrorState
            title="Something went wrong"
            description="Unable to load data. Please try again later."
            action={
              <Button variant="outline" size="sm" onClick={() => {}}>
                Retry
              </Button>
            }
          />
        </div>
      </section>

      {/* Pagination */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Pagination</h2>
        <div className="flex justify-center">
          <Pagination page={1} pageSize={10} total={142} onPageChange={() => {}} />
        </div>
      </section>

      {/* Dialogs */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Dialogs & Confirm</h2>
        <div className="flex gap-4">
          <Button onClick={() => setDialogOpen(true)}>Open Dialog</Button>
          <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
            Open Confirm
          </Button>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Action</DialogTitle>
              <DialogDescription>This will perform the selected action.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setDialogOpen(false)}>Confirm</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete Record"
          description="This action cannot be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={() => {}}
        />
      </section>

      {/* Tabs */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Tabs</h2>
        <Tabs defaultValue="overview" className="w-80">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="mt-4">
            Overview content goes here.
          </TabsContent>
          <TabsContent value="details" className="mt-4">
            Details content goes here.
          </TabsContent>
          <TabsContent value="settings" className="mt-4">
            Settings content goes here.
          </TabsContent>
        </Tabs>
      </section>

      {/* Skeletons */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Skeletons</h2>
        <div className="max-w-md space-y-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-8 w-full" />
          <SkeletonLine count={4} />
        </div>
      </section>

      {/* Popover & Sheet */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Popover & Sheet</h2>
        <div className="flex gap-4">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">Open Popover</Button>
            </PopoverTrigger>
            <PopoverContent>
              <p className="text-sm">This is popover content.</p>
            </PopoverContent>
          </Popover>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">Open Sheet</Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Sheet Title</SheetTitle>
              </SheetHeader>
              <p className="text-sm">This is sheet content.</p>
            </SheetContent>
          </Sheet>
        </div>
      </section>

      {/* User Menu */}
      <section>
        <h2 className="text-lg font-semibold mb-4">User Menu</h2>
        <div className="max-w-xs">
          <UserMenu user={user} onSignOut={() => {}} />
        </div>
      </section>

      {/* Card */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Card</h2>
        <Card>
          <CardHeader>
            <CardTitle>Card Title</CardTitle>
            <CardDescription>Card description goes here.</CardDescription>
          </CardHeader>
          <CardContent>Card content</CardContent>
          <CardFooter>
            <Button variant="outline" size="sm">
              Action
            </Button>
          </CardFooter>
        </Card>
      </section>

      {/* Select + Switch */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Select & Switch</h2>
        <div className="flex gap-8">
          <div className="w-48">
            <Label>Status</Label>
            <Select defaultValue="approved">
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Switch defaultChecked />
            <Label htmlFor="switch">Enable notifications</Label>
          </div>
        </div>
      </section>
    </div>
  );
}
