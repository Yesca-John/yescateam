// Leaderboards Tab Component
'use client';

import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Game, TeamScore } from '@/types/games';
import { LiveLeaderboard } from './LiveLeaderboard';
import { motion } from 'framer-motion';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Play, StopCircle, Calendar, Trophy } from 'lucide-react';

export function LeaderboardsTab() {
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [teams, setTeams] = useState<TeamScore[]>([]);
  const [loading, setLoading] = useState(true);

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

      // Auto-select first active game, fallback to first game
      if (!selectedGame && gamesList.length > 0) {
        const activeGame = gamesList.find(g => g.status === 'active') || gamesList[0];
        setSelectedGame(activeGame);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch teams for selected game (real-time updates)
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
      setTeams(teamsList);
    });

    return () => unsubscribe();
  }, [selectedGame]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (games.length === 0) {
    return (
      <div className="text-center py-12 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
        <p className="text-gray-500">No games available yet</p>
        <p className="text-sm text-gray-400 mt-2">Create a game from the Games tab to see leaderboards</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Premium Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 p-8 shadow-2xl">
        <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,.05)_25%,rgba(255,255,255,.05)_50%,transparent_50%,transparent_75%,rgba(255,255,255,.05)_75%,rgba(255,255,255,.05))] bg-[length:60px_60px]" />
        <div className="relative flex items-center justify-between flex-wrap gap-4">
          <div>
            <h2 className="text-4xl font-black text-white mb-2 flex items-center gap-3">
              <Trophy className="w-10 h-10" />
              Live Leaderboard
            </h2>
            <p className="text-blue-100 text-lg">
              Real-time rankings • YESCA Youth Camp 2026
            </p>
          </div>

          {selectedGame && (
            <div className="flex items-center gap-3">
              {selectedGame.status === 'active' && (
                <div className="relative">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex items-center gap-2 px-5 py-2 rounded-full bg-green-500 text-white text-base font-bold shadow-lg">
                    <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                    LIVE
                  </span>
                </div>
              )}
              {selectedGame.status === 'completed' && (
                <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/20 backdrop-blur text-white text-base font-semibold border border-white/30">
                  <StopCircle className="w-4 h-4" />
                  Completed
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Game Selector - Premium Design */}
      <div className="bg-white rounded-2xl border-2 border-gray-200 shadow-lg p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2">
            <label className="text-base font-bold text-gray-700 mb-3 block flex items-center gap-2">
              <Play className="w-5 h-5 text-blue-600" />
              Select Game
            </label>
            <Select
              value={selectedGame?.gameId || ''}
              onValueChange={(value) => {
                const game = games.find(g => g.gameId === value);
                if (game) setSelectedGame(game);
              }}
            >
              <SelectTrigger className="h-12 text-base font-medium border-2 hover:border-blue-500 transition-colors">
                <SelectValue placeholder="Choose a game to display" />
              </SelectTrigger>
              <SelectContent>
                {games.map((game) => (
                  <SelectItem key={game.gameId} value={game.gameId} className="text-base">
                    <div className="flex items-center gap-3 py-1">
                      <div className={`w-2 h-2 rounded-full ${game.status === 'active' ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                      <span className="font-medium">{game.gameName}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        {game.status}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedGame && (
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-200">
              <label className="text-sm font-bold text-gray-700 mb-3 block uppercase tracking-wide">
                Game Stats
              </label>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600 font-medium">Total Questions:</span>
                  <span className="font-bold text-gray-900">{selectedGame.totalQuestions}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600 font-medium">Points/Question:</span>
                  <span className="font-bold text-blue-600">{selectedGame.marksPerQuestion} pts</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500 pt-2 border-t border-blue-200">
                  <Calendar className="w-3 h-3" />
                  {new Date(selectedGame.createdAt).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric', 
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Leaderboard - Full Screen Display */}
      {selectedGame && (
        <div className="bg-black rounded-2xl overflow-hidden shadow-2xl">
          <LiveLeaderboard
            teams={teams}
            marksPerQuestion={selectedGame.marksPerQuestion}
            gameName={selectedGame.gameName}
          />
        </div>
      )}
    </div>
  );
}
