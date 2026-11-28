// End Game API
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';

export async function POST(request: NextRequest) {
  try {
    const { gameId } = await request.json();

    if (!gameId) {
      return NextResponse.json(
        { error: 'Missing gameId' },
        { status: 400 }
      );
    }

    const gameRef = adminDb
      .collection('camps')
      .doc('yc26')
      .collection('games')
      .doc(gameId);

    await gameRef.update({
      status: 'completed',
      updatedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: 'Game ended successfully',
    });
  } catch (error) {
    console.error('End game error:', error);
    return NextResponse.json(
      { error: 'Failed to end game', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
