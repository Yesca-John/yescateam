// Update Current Question API
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';

export async function POST(request: NextRequest) {
  try {
    const { gameId, currentQuestion } = await request.json();

    if (!gameId || currentQuestion === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const gameRef = adminDb
      .collection('camps')
      .doc('yc26')
      .collection('games')
      .doc(gameId);

    await gameRef.update({
      currentQuestion,
      updatedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: 'Current question updated successfully',
    });
  } catch (error) {
    console.error('Update question error:', error);
    return NextResponse.json(
      { error: 'Failed to update question', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
