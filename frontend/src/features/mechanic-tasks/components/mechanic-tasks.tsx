'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, ChevronDown, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { BsDate } from '@/components/shared/bs-date';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useMechanicTasks, useUpdateTaskStatus } from '@/features/mechanic-tasks/api/hooks';
import {
  MECHANIC_TASK_PAGE_SIZE,
  allowedMechanicTransitions,
  formatMechanicTaskDisplayStatus,
  type MechanicTask,
  type MechanicTaskActionTarget,
} from '@/features/mechanic-tasks/schemas/task';

const actionButtonClass =
  'inline-flex h-8 min-w-[124px] items-center justify-between gap-2 rounded-lg bg-muted px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-100';

function TaskActionCell({
  task,
  pending,
  onTransition,
}: {
  task: MechanicTask;
  pending: boolean;
  onTransition: (task: MechanicTask, target: MechanicTaskActionTarget) => void;
}) {
  const transitions = allowedMechanicTransitions(task.status);

  if (pending) {
    return (
      <button
        type="button"
        disabled
        className={actionButtonClass}
        aria-label="Updating task status"
      >
        <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
        <span className="flex-1 text-left">Updating...</span>
      </button>
    );
  }

  if (transitions.length === 0) {
    const completed = task.status === 'COMPLETED';
    return (
      <button
        type="button"
        disabled
        className={cn(actionButtonClass, 'justify-center gap-1.5 text-muted-foreground')}
      >
        {completed && <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />}
        {formatMechanicTaskDisplayStatus(task.displayStatus)}
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={actionButtonClass}
          aria-label={`Change status for ${task.code}`}
        >
          {formatMechanicTaskDisplayStatus(task.displayStatus)}
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[180px]">
        {transitions.map((transition) => (
          <DropdownMenuItem
            key={transition.target}
            onSelect={() => onTransition(task, transition.target)}
          >
            {transition.actionLabel}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MechanicTasks() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const [pendingTaskId, setPendingTaskId] = React.useState<string | null>(null);
  const [confirmTask, setConfirmTask] = React.useState<MechanicTask | null>(null);

  const tasksQuery = useMechanicTasks({ page, limit: MECHANIC_TASK_PAGE_SIZE });
  const updateMutation = useUpdateTaskStatus();

  async function applyTransition(task: MechanicTask, target: MechanicTaskActionTarget) {
    setPendingTaskId(task.id);
    try {
      await updateMutation.mutateAsync({ id: task.id, input: { status: target } });
      toast({
        title: target === 'IN_PROGRESS' ? 'Task started' : 'Task completed',
        description:
          target === 'IN_PROGRESS'
            ? `${task.code} is now In Progress.`
            : `${task.code} has been marked as Completed.`,
      });
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not update task status',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
      if (normalised.code === 'INVALID_STATE_TRANSITION' || normalised.code === 'NOT_FOUND') {
        void tasksQuery.refetch();
      }
    } finally {
      setPendingTaskId(null);
    }
  }

  function handleTransition(task: MechanicTask, target: MechanicTaskActionTarget) {
    if (target === 'COMPLETED') {
      setConfirmTask(task);
      return;
    }
    void applyTransition(task, target);
  }

  function handlePageChange(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) {
      params.delete('page');
    } else {
      params.set('page', String(nextPage));
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const items = tasksQuery.data?.data ?? [];
  const meta = tasksQuery.data?.meta;

  const columns: DataTableProps<MechanicTask>['columns'] = [
    {
      key: 'sn',
      header: 'SN',
      className: 'w-[56px]',
      render: (_v: unknown, row: MechanicTask) => {
        const index = items.findIndex((item) => item.id === row.id);
        return (
          <span className="font-mono text-xs text-muted-foreground">
            {(page - 1) * MECHANIC_TASK_PAGE_SIZE + index + 1}
          </span>
        );
      },
    },
    {
      key: 'vehicle',
      header: 'Vehicle ID',
      render: (_v: unknown, row: MechanicTask) => (
        <div className="min-w-[150px]">
          <p className="font-mono text-[13px] font-bold leading-5 text-foreground">
            {row.vehicle?.code ?? '—'}
          </p>
          {row.vehicle && (
            <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
              {row.vehicle.plateNumber} · {row.vehicle.name}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'issue',
      header: 'Issue',
      render: (_v: unknown, row: MechanicTask) => (
        <div className="min-w-[210px] max-w-[290px]">
          <p className="text-[13px] font-semibold leading-5 text-foreground">{row.title}</p>
          {row.issueDescription && (
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
              {row.issueDescription}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (_v: unknown, row: MechanicTask) => (
        <StatusBadge
          status={row.status}
          label={formatMechanicTaskDisplayStatus(row.displayStatus)}
          tone={row.status === 'APPROVED' ? 'danger' : undefined}
        />
      ),
    },
    {
      key: 'completedAt',
      header: 'Completed Date',
      render: (_v: unknown, row: MechanicTask) =>
        row.completedAt ? (
          <BsDate
            date={row.completedAt}
            className="whitespace-nowrap text-[13px] text-foreground"
          />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'action',
      header: 'Action',
      className: 'text-right',
      render: (_v: unknown, row: MechanicTask) => (
        <div className="flex justify-end">
          <TaskActionCell
            task={row}
            pending={pendingTaskId === row.id}
            onTransition={handleTransition}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assigned Tasks"
        description="Review work orders allocated to you, track service progress, and mark completed jobs upon finishing."
      />

      {tasksQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load your assigned tasks"
            description={getErrorMessage(tasksQuery.error.code, tasksQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => tasksQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          loading={tasksQuery.isPending}
          empty={!tasksQuery.isPending && items.length === 0}
          emptyTitle="No assigned tasks"
          emptyDescription="Work orders assigned to you by an admin will appear here."
          rowKey={(row) => row.id}
          footer={
            meta && meta.total > 0 ? (
              <Pagination
                embedded
                page={page}
                pageSize={MECHANIC_TASK_PAGE_SIZE}
                total={meta.total}
                itemLabel="assigned tasks"
                onPageChange={handlePageChange}
              />
            ) : undefined
          }
        />
      )}

      <ConfirmDialog
        open={confirmTask !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmTask(null);
        }}
        title="Mark task as completed?"
        description={
          confirmTask
            ? `${confirmTask.code} will be marked as Completed. An invoice draft will be created for the customer.`
            : undefined
        }
        confirmLabel="Mark as Completed"
        onConfirm={() => {
          if (confirmTask) void applyTransition(confirmTask, 'COMPLETED');
        }}
      />
    </div>
  );
}
