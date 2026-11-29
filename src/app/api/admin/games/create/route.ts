// Create New Game API
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { generateGameId, validateGameName, validateMarksPerQuestion, validateTotalQuestions } from '@/lib/games/gameUtils';
import { TEAM_NAMES } from '@/types/games';

export async function POST(request: NextRequest) {
  try {
    const { gameName, marksPerQuestion, totalQuestions, createdBy } = await request.json();

    // Validation
    if (!validateGameName(gameName)) {
      return NextResponse.json(
        { error: 'Game name must be between 3 and 100 characters' },
        { status: 400 }
      );
    }

    if (!validateMarksPerQuestion(marksPerQuestion)) {
      return NextResponse.json(
        { error: 'Marks per question must be a positive integer (1-100)' },
        { status: 400 }
      );
    }

    if (!validateTotalQuestions(totalQuestions)) {
      return NextResponse.json(
        { error: 'Total questions must be a positive integer (1-200)' },
        { status: 400 }
      );
    }

    const gameId = generateGameId();
    const timestamp = new Date().toISOString();

    // Create game document
    const gameRef = adminDb.collection('camps').doc('yc26').collection('games').doc(gameId);
    
    await gameRef.set({
      gameId,
      gameName,
      marksPerQuestion,
      currentQuestion: 1,
      totalQuestions,
      status: 'active',
      createdAt: timestamp,
      createdBy: createdBy || 'admin',
      updatedAt: timestamp,
    });

    // Initialize all 30 team documents with zero scores
    const batch = adminDb.batch();
    
    TEAM_NAMES.forEach((teamName) => {
      const teamRef = gameRef.collection('teams').doc(teamName);
      batch.set(teamRef, {
        teamName,
        totalScore: 0,
        questionsAnswered: 0,
        lastUpdated: timestamp,
      });
    });

    await batch.commit();

    return NextResponse.json({
      success: true,
      gameId,
      message: 'Game created successfully',
    });
  } catch (error) {
    console.error('Create game error:', error);
    return NextResponse.json(
      { error: 'Failed to create game', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
