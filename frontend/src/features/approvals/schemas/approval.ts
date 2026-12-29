export interface ApprovalApplicant {
  id: string;
  code: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: string;
  createdAt: string;
}

export interface ApprovalsListResponse {
  data: ApprovalApplicant[];
}

export interface ApprovalsCountResponse {
  data: { count: number };
}

export interface ApprovalActionResult {
  id: string;
  status: string;
}

export interface BatchApproveResponse {
  data: { approved: number };
}
