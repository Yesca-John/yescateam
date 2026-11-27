import { NextResponse } from 'next/server';
import { YC27Error } from './yc27-access';

export function yc27Reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store, private', Vary: 'Authorization' },
  });
}
export function yc27Failure(error: unknown) {
  if (error instanceof YC27Error)
    return yc27Reply({ error: error.message }, error.status);
  console.error('[YC27] Registration/payment request failed.');
  return yc27Reply(
    { error: 'Your request could not be completed. Please try again.' },
    503,
  );
}
export async function yc27Body(
  request: Request,
): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (raw.length > 16000)
    throw new YC27Error('Registration request is too large.', 413);
  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== 'object' || Array.isArray(body))
      throw new Error();
    return body;
  } catch {
    throw new YC27Error('Invalid registration request.');
  }
}
