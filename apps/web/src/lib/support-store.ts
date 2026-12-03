export interface InMemorySupportTicket {
  id: string;
  ticket_code: string;
  created_by: string | null;
  provider_id: string | null;
  category: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  requester_role: string;
  requester_name: string;
  requester_email: string;
  requester_phone: string;
  resolution_note?: string | null;
  promo_code_granted?: string | null;
  created_at: string;
  messages: Array<{
    id: string;
    sender_role: string;
    sender_name: string;
    message: string;
    created_at: string;
  }>;
}

export const inMemorySupportTickets = new Map<string, InMemorySupportTicket>();
