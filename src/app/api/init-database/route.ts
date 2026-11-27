import { NextResponse } from 'next/server';

// Retired: no request to this URL may initialize data or reset counters.
// Deliberately contains no Firebase import or database write.
function disabled() {
  return NextResponse.json(
    { error: 'Database initialization and counter reset through this API are disabled.' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } },
  );
}
export const GET = disabled;
export const POST = disabled;
export const PUT = disabled;
export const PATCH = disabled;
export const DELETE = disabled;
