export interface YC27PaymentView {
  draft_id: string;
  status: 'draft' | 'payment_pending' | 'confirmed' | 'review_required';
  order_id: string | null;
  registration_id: string | null;
  full_name: string;
  registration_type: 'normal' | 'faithbox';
  fee_paise: number;
  extra_contribution_paise: number;
  total_paise: number;
  payment_status: string;
  redirect_url: string | null;
  can_retry: boolean;
  member_id: string | null;
  registration_number: number | null;
  warning: string;
  checkout_open: boolean;
}
