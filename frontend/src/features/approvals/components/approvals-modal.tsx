'use client';

import * as React from 'react';
import { CheckCheck, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { SearchInput } from '@/components/shared/search-input';
import { Skeleton } from '@/components/shared/skeletons';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import {
  useApprovals,
  useApproveApplicant,
  useBatchApprove,
  useDeclineApplicant,
} from '../api/hooks';
import type { ApprovalApplicant } from '../schemas/approval';
import { ApprovalCard } from './approval-card';

export interface ApprovalsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ApprovalsModal({ open, onOpenChange }: ApprovalsModalProps) {
  const { toast } = useToast();
  const [search, setSearch] = React.useState('');
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [confirmBatch, setConfirmBatch] = React.useState(false);

  const approvalsQuery = useApprovals(search);
  const approveMutation = useApproveApplicant();
  const declineMutation = useDeclineApplicant();
  const batchMutation = useBatchApprove();

  React.useEffect(() => {
    if (!open) {
      setSearch('');
      setPendingId(null);
      setConfirmBatch(false);
    }
  }, [open]);

  const applicants = approvalsQuery.data?.data ?? [];
  const batchPending = batchMutation.isPending;

  async function handleApprove(applicant: ApprovalApplicant) {
    setPendingId(applicant.id);
    try {
      await approveMutation.mutateAsync(applicant.id);
      toast({
        title: 'Mechanic approved',
        description: `${applicant.fullName} can now log in to the mechanic portal.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      toast({
        title: 'Could not approve applicant',
        description: getErrorMessage(error.code, error.message),
        variant: 'destructive',
      });
      if (error.code === 'NOT_FOUND') void approvalsQuery.refetch();
    } finally {
      setPendingId(null);
    }
  }

  async function handleDecline(applicant: ApprovalApplicant) {
    setPendingId(applicant.id);
    try {
      await declineMutation.mutateAsync(applicant.id);
      toast({
        title: 'Application declined',
        description: `${applicant.fullName}'s sign-up request was declined.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      toast({
        title: 'Could not decline applicant',
        description: getErrorMessage(error.code, error.message),
        variant: 'destructive',
      });
      if (error.code === 'NOT_FOUND') void approvalsQuery.refetch();
    } finally {
      setPendingId(null);
    }
  }

  async function handleBatchApprove() {
    try {
      const result = await batchMutation.mutateAsync({ all: true });
      toast({
        title: 'Applicants approved',
        description: `${result.data.approved} pending mechanic${result.data.approved === 1 ? '' : 's'} approved.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      toast({
        title: 'Could not batch approve',
        description: getErrorMessage(error.code, error.message),
        variant: 'destructive',
      });
      void approvalsQuery.refetch();
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-0 !bg-surface !p-0 sm:max-w-[960px]">
          <div className="bg-card px-6 pt-6 sm:px-8 sm:pt-7">
            <DialogHeader className="space-y-2">
              <div className="flex items-center gap-2.5 pr-8">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-warning" />
                <DialogTitle className="text-[20px] font-bold leading-tight tracking-[-0.01em]">
                  Account Approval Requests
                </DialogTitle>
                {applicants.length > 0 && (
                  <span className="inline-flex items-center rounded-full border border-warning/30 bg-warning-soft px-2.5 py-0.5 text-[11px] font-bold text-warning-soft-foreground">
                    {applicants.length} Pending
                  </span>
                )}
              </div>
              <DialogDescription className="text-sm leading-5 text-muted-foreground">
                Review and verify new Mechanic sign-up requests awaiting workshop access
                authorization.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 border-t border-border pt-4">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search by applicant name, phone, or email..."
                className="max-w-md"
              />
            </div>
          </div>

          <div className="px-6 py-5 sm:px-8">
            {approvalsQuery.isError ? (
              <ErrorState
                title="Could not load pending approvals"
                description={getErrorMessage(
                  approvalsQuery.error.code,
                  approvalsQuery.error.message
                )}
                action={
                  <Button variant="outline" size="sm" onClick={() => approvalsQuery.refetch()}>
                    <RefreshCw />
                    Try Again
                  </Button>
                }
              />
            ) : approvalsQuery.isPending ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="space-y-4 rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center gap-3">
                      <Skeleton width="2.25rem" height="2.25rem" radius="9999px" />
                      <div className="flex-1 space-y-2">
                        <Skeleton width="60%" height="0.875rem" />
                        <Skeleton width="35%" height="0.75rem" />
                      </div>
                    </div>
                    <Skeleton height="3.5rem" radius="0.5rem" />
                    <Skeleton width="55%" height="0.75rem" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <Skeleton height="2.25rem" radius="0.5rem" />
                      <Skeleton height="2.25rem" radius="0.5rem" />
                    </div>
                  </div>
                ))}
              </div>
            ) : applicants.length === 0 ? (
              <div className="rounded-xl border border-border bg-card">
                <EmptyState
                  title={search.trim() ? 'No matching applicants' : 'No pending approvals'}
                  description={
                    search.trim()
                      ? 'Try a different name, phone number, or email.'
                      : 'New mechanic sign-up requests will appear here for review.'
                  }
                />
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {applicants.map((applicant) => (
                  <ApprovalCard
                    key={applicant.id}
                    applicant={applicant}
                    pending={pendingId === applicant.id}
                    actionsDisabled={batchPending}
                    onApprove={handleApprove}
                    onDecline={handleDecline}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-border bg-card px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="text-xs text-muted-foreground">
              Showing <span className="font-semibold text-foreground">{applicants.length}</span>{' '}
              pending account application{applicants.length === 1 ? '' : 's'} awaiting review
            </p>
            <div className="flex items-center gap-2.5">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                type="button"
                variant="info"
                disabled={applicants.length === 0 || batchPending || pendingId !== null}
                onClick={() => setConfirmBatch(true)}
              >
                {batchPending ? <Loader2 className="animate-spin" /> : <CheckCheck />}
                {batchPending ? 'Approving...' : 'Batch Approve All'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmBatch}
        onOpenChange={setConfirmBatch}
        title="Approve all pending mechanics?"
        description={`${applicants.length} pending mechanic application${applicants.length === 1 ? '' : 's'} will be approved and notified by email.`}
        confirmLabel="Approve All"
        onConfirm={() => {
          void handleBatchApprove();
        }}
      />
    </>
  );
}
