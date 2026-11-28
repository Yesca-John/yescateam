// Full-Screen Live Leaderboard for Screen Sharing
'use client';

import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, where } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Game, TeamScore } from '@/types/games';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Crown, Star, Zap, Sparkles } from 'lucide-react';

export default function FullScreenLeaderboard() {
  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [teams, setTeams] = useState<TeamScore[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Fetch active game
  useEffect(() => {
    const gamesRef = collection(db, 'camps', 'yc26', 'games');
    const q = query(gamesRef, where('status', '==', 'active'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const game = snapshot.docs[0].data() as Game;
        setActiveGame(game);
      } else {
        setActiveGame(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // Fetch teams for active game
  useEffect(() => {
    if (!activeGame) {
      setTeams([]);
      return;
    }

    const teamsRef = collection(db, 'camps', 'yc26', 'games', activeGame.gameId, 'teams');
    
    const unsubscribe = onSnapshot(teamsRef, (snapshot) => {
      const teamsList: TeamScore[] = [];
      snapshot.forEach((doc) => {
        teamsList.push(doc.data() as TeamScore);
      });
      setTeams(teamsList);
    });

    return () => unsubscribe();
  }, [activeGame]);

  // Update clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Sort teams
  const rankedTeams = [...teams].sort((a, b) => {
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    return b.questionsAnswered - a.questionsAnswered;
  });

  const maxScore = rankedTeams[0]?.totalScore || 10;

  const getPositionStyles = (position: number) => {
    switch (position) {
      case 1:
        return {
          gradient: 'from-yellow-400 via-yellow-500 to-amber-600',
          glow: 'shadow-[0_0_50px_rgba(251,191,36,0.6)]',
          border: 'border-yellow-400',
          icon: '👑',
        };
      case 2:
        return {
          gradient: 'from-slate-300 via-slate-400 to-slate-500',
          glow: 'shadow-[0_0_40px_rgba(148,163,184,0.5)]',
          border: 'border-slate-400',
          icon: '🥈',
        };
      case 3:
        return {
          gradient: 'from-orange-400 via-orange-500 to-orange-600',
          glow: 'shadow-[0_0_40px_rgba(251,146,60,0.5)]',
          border: 'border-orange-400',
          icon: '🥉',
        };
      default:
        return {
          gradient: 'from-blue-500 via-indigo-600 to-purple-600',
          glow: 'shadow-xl',
          border: 'border-blue-500/40',
          icon: null,
        };
    }
  };

  if (!activeGame) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <Star className="w-32 h-32 text-yellow-400 mx-auto mb-8 animate-pulse" />
          <h1 className="text-6xl font-black text-white mb-4">
            No Active Game
          </h1>
          <p className="text-2xl text-blue-200">
            Waiting for the competition to begin...
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 overflow-hidden">
      {/* Animated Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff22_1px,transparent_1px),linear-gradient(to_bottom,#ffffff22_1px,transparent_1px)] bg-[size:40px_40px]" />
      </div>

      <div className="relative z-10 p-8 space-y-8">
        {/* Header */}
        <motion.div
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-gradient-to-r from-blue-600/30 via-indigo-600/30 to-purple-600/30 backdrop-blur-xl rounded-3xl border-2 border-white/20 p-8 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <motion.div
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ duration: 3, repeat: Infinity }}
              >
                <Trophy className="w-20 h-20 text-yellow-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.8)]" />
              </motion.div>
              <div>
                <h1 className="text-5xl font-black text-white mb-2 tracking-tight">
                  {activeGame.gameName}
                </h1>
                <p className="text-2xl text-blue-200 font-semibold">
                  YESCA Youth Camp 2026 • Live Leaderboard
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="text-7xl font-black bg-gradient-to-br from-yellow-400 to-orange-500 bg-clip-text text-transparent mb-2">
                Q{activeGame.currentQuestion}
              </div>
              <div className="text-xl text-white/80 font-medium">
                of {activeGame.totalQuestions}
              </div>
              <div className="text-sm text-blue-300 mt-2">
                {currentTime.toLocaleTimeString()}
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-6 relative h-4 bg-black/30 rounded-full overflow-hidden backdrop-blur">
            <motion.div
              initial={{ width: 0 }}
              animate={{ 
                width: `${(activeGame.currentQuestion / activeGame.totalQuestions) * 100}%` 
              }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 rounded-full shadow-lg"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-pulse" />
            </motion.div>
          </div>
        </motion.div>

        {/* Top 3 Podium - Larger */}
        {rankedTeams.length >= 3 && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-3 gap-8 mb-8"
          >
            {/* 2nd Place */}
            <div className="flex flex-col items-center pt-16">
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 2, repeat: Infinity, delay: 0.2 }}
                className={`w-32 h-32 rounded-full bg-gradient-to-br ${getPositionStyles(2).gradient} flex items-center justify-center ${getPositionStyles(2).glow} border-4 border-white/50`}
              >
                <span className="text-6xl">🥈</span>
              </motion.div>
              <div className="mt-6 text-center">
                <p className="text-3xl font-black text-white mb-2">{rankedTeams[1].teamName}</p>
                <motion.p
                  key={rankedTeams[1].totalScore}
                  initial={{ scale: 1.3 }}
                  animate={{ scale: 1 }}
                  className="text-6xl font-black bg-gradient-to-br from-slate-300 to-slate-500 bg-clip-text text-transparent"
                >
                  {rankedTeams[1].totalScore}
                </motion.p>
                <p className="text-xl text-slate-300 mt-2">{rankedTeams[1].questionsAnswered} answers</p>
              </div>
              <div className="h-32 w-full mt-4 bg-gradient-to-t from-slate-500 to-slate-400 rounded-t-3xl border-4 border-white/30 shadow-2xl flex items-center justify-center">
                <span className="text-6xl font-black text-white drop-shadow-2xl">2</span>
              </div>
            </div>

            {/* 1st Place - Elevated */}
            <div className="flex flex-col items-center">
              <motion.div
                animate={{ 
                  rotate: [0, 10, -10, 0],
                  y: [0, -15, 0]
                }}
                transition={{ duration: 3, repeat: Infinity }}
                className="relative"
              >
                <Sparkles className="absolute -top-4 -right-4 w-10 h-10 text-yellow-400 animate-pulse" />
                <Sparkles className="absolute -top-4 -left-4 w-8 h-8 text-yellow-300 animate-pulse" style={{ animationDelay: '0.5s' }} />
                <div className={`w-40 h-40 rounded-full bg-gradient-to-br ${getPositionStyles(1).gradient} flex items-center justify-center ${getPositionStyles(1).glow} border-4 border-white ring-8 ring-yellow-400/30`}>
                  <span className="text-7xl">👑</span>
                </div>
              </motion.div>
              <div className="mt-6 text-center">
                <p className="text-4xl font-black text-yellow-400 mb-2">{rankedTeams[0].teamName}</p>
                <motion.p
                  key={rankedTeams[0].totalScore}
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="text-8xl font-black bg-gradient-to-br from-yellow-400 via-yellow-500 to-orange-500 bg-clip-text text-transparent drop-shadow-2xl"
                >
                  {rankedTeams[0].totalScore}
                </motion.p>
                <p className="text-2xl text-yellow-200 mt-2">{rankedTeams[0].questionsAnswered} answers</p>
              </div>
              <div className="h-40 w-full mt-4 bg-gradient-to-t from-yellow-600 to-yellow-400 rounded-t-3xl border-4 border-white shadow-2xl flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/30 animate-pulse" />
                <span className="text-7xl font-black text-white drop-shadow-2xl relative z-10">1</span>
              </div>
            </div>

            {/* 3rd Place */}
            <div className="flex flex-col items-center pt-20">
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 2, repeat: Infinity, delay: 0.4 }}
                className={`w-32 h-32 rounded-full bg-gradient-to-br ${getPositionStyles(3).gradient} flex items-center justify-center ${getPositionStyles(3).glow} border-4 border-white/50`}
              >
                <span className="text-6xl">🥉</span>
              </motion.div>
              <div className="mt-6 text-center">
                <p className="text-3xl font-black text-white mb-2">{rankedTeams[2].teamName}</p>
                <motion.p
                  key={rankedTeams[2].totalScore}
                  initial={{ scale: 1.3 }}
                  animate={{ scale: 1 }}
                  className="text-6xl font-black bg-gradient-to-br from-orange-400 to-orange-600 bg-clip-text text-transparent"
                >
                  {rankedTeams[2].totalScore}
                </motion.p>
                <p className="text-xl text-orange-200 mt-2">{rankedTeams[2].questionsAnswered} answers</p>
              </div>
              <div className="h-28 w-full mt-4 bg-gradient-to-t from-orange-600 to-orange-400 rounded-t-3xl border-4 border-white/30 shadow-2xl flex items-center justify-center">
                <span className="text-6xl font-black text-white drop-shadow-2xl">3</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Rest of Rankings - Compact Grid */}
        {rankedTeams.length > 3 && (
          <div className="grid grid-cols-2 gap-6">
            <AnimatePresence mode="popLayout">
              {rankedTeams.slice(3).map((team, idx) => {
                const position = idx + 4;
                const scorePercentage = maxScore > 0 ? (team.totalScore / maxScore) * 100 : 0;
                const styles = getPositionStyles(position);

                return (
                  <motion.div
                    key={team.teamName}
                    layout
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.5 }}
                    className={`relative bg-white/10 backdrop-blur-lg rounded-2xl border-2 ${styles.border} overflow-hidden ${styles.glow} group`}
                  >
                    {/* Progress Background */}
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${scorePercentage}%` }}
                      transition={{ duration: 1 }}
                      className={`absolute inset-y-0 left-0 bg-gradient-to-r ${styles.gradient} opacity-20`}
                    />

                    <div className="relative flex items-center gap-4 p-6">
                      {/* Position */}
                      <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${styles.gradient} flex items-center justify-center shadow-xl border-2 border-white/30`}>
                        <span className="text-3xl font-black text-white drop-shadow-lg">{position}</span>
                      </div>

                      {/* Team Info */}
                      <div className="flex-1">
                        <h3 className="text-2xl font-bold text-white mb-1">{team.teamName}</h3>
                        <div className="flex items-center gap-2 text-blue-200">
                          <Zap className="w-4 h-4" />
                          <span className="text-sm font-medium">{team.questionsAnswered} answered</span>
                        </div>
                      </div>

                      {/* Score */}
                      <motion.div
                        key={team.totalScore}
                        initial={{ scale: 1.5 }}
                        animate={{ scale: 1 }}
                        className="text-right"
                      >
                        <p className={`text-5xl font-black bg-gradient-to-br ${styles.gradient} bg-clip-text text-transparent`}>
                          {team.totalScore}
                        </p>
                      </motion.div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {/* Live Indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed bottom-8 right-8 flex items-center gap-3 bg-red-500/90 backdrop-blur-lg px-6 py-3 rounded-full shadow-2xl border-2 border-white/30"
        >
          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-4 h-4 bg-white rounded-full"
          />
          <span className="text-white font-black text-xl uppercase tracking-wider">Live</span>
        </motion.div>
      </div>
    </div>
  );
}
