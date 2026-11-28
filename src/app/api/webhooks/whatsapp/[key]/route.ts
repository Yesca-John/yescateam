import { NextRequest, NextResponse } from 'next/server';
import { constantTimeEqual, whatsappConfig } from '@/lib/whatsapp/config';
import { receiveWebhook, verifyWebhook } from '@/lib/whatsapp/webhook';

export const runtime = 'nodejs';
export const maxDuration = 60;

async function authorize(params: Promise<{ key: string }>) {
  const { secret } = whatsappConfig();
  if (!secret) return new NextResponse('Webhook is not configured', { status: 503 });
  return constantTimeEqual((await params).key, secret) ? null : new NextResponse('Forbidden', { status: 403 });
}

export async function GET(request: NextRequest, context: { params: Promise<{ key: string }> }) {
  return await authorize(context.params) || verifyWebhook(request);
}
export async function POST(request: NextRequest, context: { params: Promise<{ key: string }> }) {
  return await authorize(context.params) || receiveWebhook(request, true);
}
