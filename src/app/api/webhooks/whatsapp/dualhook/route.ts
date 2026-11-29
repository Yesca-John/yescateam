import { NextRequest } from 'next/server';
import { receiveWebhook, verifyWebhook } from '@/lib/whatsapp/webhook';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Independent from the legacy Meta callback at /api/webhooks/whatsapp.
export const GET = verifyWebhook;
export function POST(request: NextRequest) { return receiveWebhook(request); }
