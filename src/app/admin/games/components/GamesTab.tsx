// Games Tab Component
'use client';

import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/contexts/AuthContext';
import { Game, TeamScore } from '@/types/games';
import { CreateGameModal } from './CreateGameModal';
import { TeamScoreGrid } from './TeamScoreGrid';
import { QuestionNavigator } from './QuestionNavigator';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Plus, StopCircle, Play } from 'lucide-react';

export function GamesTab() {
  const { user } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [teams, setTeams] = useState<TeamScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [updatingScore, setUpdatingScore] = useState(false);
  const [updatingQuestion, setUpdatingQuestion] = useState(false);

  // Fetch all games
  useEffect(() => {
    const gamesRef = collection(db, 'camps', 'yc26', 'games');
    const q = query(gamesRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const gamesList: Game[] = [];
      snapshot.forEach((doc) => {
        gamesList.push(doc.data() as Game);
      });
      setGames(gamesList);
      setLoading(false);

      // Auto-select first active game
      if (!selectedGame && gamesList.length > 0) {
        const activeGame = gamesList.find(g => g.status === 'active') || gamesList[0];
        setSelectedGame(activeGame);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch teams for selected game
  useEffect(() => {
    if (!selectedGame) {
      setTeams([]);
      return;
    }

    const teamsRef = collection(db, 'camps', 'yc26', 'games', selectedGame.gameId, 'teams');
    
    const unsubscribe = onSnapshot(teamsRef, (snapshot) => {
      const teamsList: TeamScore[] = [];
      snapshot.forEach((doc) => {
        teamsList.push(doc.data() as TeamScore);
      });
      // Sort by team name for consistent grid display
      teamsList.sort((a, b) => a.teamName.localeCompare(b.teamName));
      setTeams(teamsList);
    });

    return () => unsubscribe();
  }, [selectedGame]);

  const handleGameCreated = async (gameId: string) => {
    // Fetch the newly created game
    const gameRef = doc(db, 'camps', 'yc26', 'games', gameId);
    const gameSnap = await getDoc(gameRef);
    if (gameSnap.exists()) {
      const newGame = gameSnap.data() as Game;
      setSelectedGame(newGame);
    }
  };

  const handleTeamClick = async (teamName: string) => {
    if (!selectedGame || updatingScore) return;

    setUpdatingScore(true);
    try {
      const response = await fetch('/api/admin/games/update-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: selectedGame.gameId,
          teamName,
          questionNumber: selectedGame.currentQuestion,
          score: selectedGame.marksPerQuestion,
          recordedBy: user?.email || 'admin',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update score');
      }

      // Success feedback
      console.log(`Awarded ${selectedGame.marksPerQuestion} points to ${teamName}`);
    } catch (error) {
      console.error('Score update error:', error);
      alert('Failed to update score. Please try again.');
    } finally {
      setUpdatingScore(false);
    }
  };

  const handleQuestionChange = async (questionNumber: number) => {
    if (!selectedGame || updatingQuestion) return;

    setUpdatingQuestion(true);
    try {
      const response = await fetch('/api/admin/games/update-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: selectedGame.gameId,
          currentQuestion: questionNumber,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update question');
      }
    } catch (error) {
      console.error('Question update error:', error);
      alert('Failed to update question. Please try again.');
    } finally {
      setUpdatingQuestion(false);
    }
  };

  const handleEndGame = async () => {
    if (!selectedGame || !confirm('Are you sure you want to end this game?')) return;

    try {
      const response = await fetch('/api/admin/games/end-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: selectedGame.gameId,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to end game');
      }

      alert('Game ended successfully');
    } catch (error) {
      console.error('End game error:', error);
      alert('Failed to end game. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Games Management</h2>
          <p className="text-sm text-gray-500 mt-1">Manage Bible game scores for YC26</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4 mr-2" />
          New Game
        </Button>
      </div>

      {games.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
          <p className="text-gray-500 mb-4">No games created yet</p>
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create First Game
          </Button>
        </div>
      ) : (
        <>
          {/* Game Selector */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Select Game
                </label>
                <Select
                  value={selectedGame?.gameId || ''}
                  onValueChange={(value) => {
                    const game = games.find(g => g.gameId === value);
                    if (game) setSelectedGame(game);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a game" />
                  </SelectTrigger>
                  <SelectContent>
                    {games.map((game) => (
                      <SelectItem key={game.gameId} value={game.gameId}>
                        {game.gameName} ({game.status})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedGame && (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Marks Per Question
                    </label>
                    <div className="text-2xl font-bold text-blue-600">
                      {selectedGame.marksPerQuestion} pts
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Status
                    </label>
                    <div className="flex items-center gap-2">
                      {selectedGame.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-medium">
                          <Play className="w-3 h-3" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-sm font-medium">
                          <StopCircle className="w-3 h-3" />
                          {selectedGame.status}
                        </span>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {selectedGame && (
            <>
              {/* Question Navigator */}
              <div className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <QuestionNavigator
                    currentQuestion={selectedGame.currentQuestion}
                    totalQuestions={selectedGame.totalQuestions}
                    onQuestionChange={handleQuestionChange}
                    disabled={updatingQuestion || selectedGame.status !== 'active'}
                  />

                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleEndGame}
                    disabled={selectedGame.status !== 'active'}
                  >
                    <StopCircle className="w-4 h-4 mr-2" />
                    End Game
                  </Button>
                </div>
              </div>

              {/* Team Grid */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <TeamScoreGrid
                  teams={teams}
                  onTeamClick={handleTeamClick}
                  marksPerQuestion={selectedGame.marksPerQuestion}
                  disabled={updatingScore || selectedGame.status !== 'active'}
                />
              </div>
            </>
          )}
        </>
      )}

      {/* Create Game Modal */}
      <CreateGameModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onGameCreated={handleGameCreated}
      />
    </div>
  );
}
