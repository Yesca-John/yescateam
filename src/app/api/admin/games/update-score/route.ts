// Update Team Score API
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(request: NextRequest) {
  try {
    const { gameId, teamName, questionNumber, score, recordedBy } = await request.json();

    if (!gameId || !teamName || questionNumber === undefined || score === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const timestamp = new Date().toISOString();

    // References
    const teamRef = adminDb
      .collection('camps')
      .doc('yc26')
      .collection('games')
      .doc(gameId)
      .collection('teams')
      .doc(teamName);

    const answerRef = teamRef
      .collection('answers')
      .doc(questionNumber.toString());

    // Check if this question was already answered
    const existingAnswer = await answerRef.get();
    const previousScore = existingAnswer.exists ? existingAnswer.data()?.score || 0 : 0;
    const scoreDifference = score - previousScore;

    // Use Firestore transaction for atomic update
    await adminDb.runTransaction(async (transaction) => {
      // Get current team data
      const teamDoc = await transaction.get(teamRef);
      
      if (!teamDoc.exists) {
        throw new Error('Team not found');
      }

      const teamData = teamDoc.data();
      const currentQuestionsAnswered = teamData?.questionsAnswered || 0;

      // Update answer document
      transaction.set(answerRef, {
        questionNumber,
        score,
        timestamp,
        recordedBy: recordedBy || 'admin',
      });

      // Update team total score using increment
      transaction.update(teamRef, {
        totalScore: FieldValue.increment(scoreDifference),
        questionsAnswered: existingAnswer.exists ? currentQuestionsAnswered : currentQuestionsAnswered + 1,
        lastUpdated: timestamp,
      });
    });

    // Get updated total score
    const updatedTeam = await teamRef.get();
    const newTotalScore = updatedTeam.data()?.totalScore || 0;

    return NextResponse.json({
      success: true,
      newTotalScore,
      message: 'Score updated successfully',
    });
  } catch (error) {
    console.error('Update score error:', error);
    return NextResponse.json(
      { error: 'Failed to update score', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
