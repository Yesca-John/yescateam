// Live Leaderboard Component - Cinematic Premium UI
'use client';

import { TeamScore } from '@/types/games';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, TrendingUp, BookOpen } from 'lucide-react';

interface LiveLeaderboardProps {
  teams: TeamScore[];
  marksPerQuestion: number;
  gameName?: string;
}

export function LiveLeaderboard({ teams, marksPerQuestion, gameName }: LiveLeaderboardProps) {
  // Sort teams by total score (descending) and questions answered (descending)
  const rankedTeams = [...teams].sort((a, b) => {
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    return b.questionsAnswered - a.questionsAnswered;
  });

  const maxScore = rankedTeams[0]?.totalScore || marksPerQuestion;

  // Color schemes for each position
  const getBarColor = (index: number) => {
    const colors = [
      'from-yellow-500 to-orange-600', // 1st - Gold
      'from-red-600 to-red-800',       // 2nd - Red
      'from-green-500 to-green-700',   // 3rd - Green
      'from-purple-500 to-purple-700', // 4th - Purple
      'from-orange-500 to-orange-700', // 5th - Orange
      'from-cyan-500 to-cyan-700',     // 6th - Cyan
      'from-lime-500 to-lime-700',     // 7th - Lime
      'from-orange-600 to-orange-800', // 8th - Dark Orange
      'from-red-500 to-red-700',       // 9th - Red
      'from-blue-500 to-blue-700',     // 10th - Blue
    ];
    return colors[index % colors.length];
  };

  return (
    <div className="relative min-h-screen bg-black overflow-hidden rounded-2xl">
      {/* Starry Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-black to-black" />
        {/* Stars */}
        {[...Array(150)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-white rounded-full"
            style={{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              opacity: Math.random() * 0.7 + 0.3,
            }}
            animate={{
              opacity: [0.3, 1, 0.3],
              scale: [1, 1.5, 1],
            }}
            transition={{
              duration: Math.random() * 3 + 2,
              repeat: Infinity,
              delay: Math.random() * 2,
            }}
          />
        ))}
      </div>

      {/* Light Rays from Bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-64 opacity-30 pointer-events-none">
        <div className="absolute bottom-0 left-1/4 w-2 h-full bg-gradient-to-t from-yellow-500/50 to-transparent transform -skew-x-12" />
        <div className="absolute bottom-0 left-1/3 w-2 h-full bg-gradient-to-t from-yellow-400/40 to-transparent transform -skew-x-6" />
        <div className="absolute bottom-0 left-2/3 w-2 h-full bg-gradient-to-t from-yellow-400/40 to-transparent transform skew-x-6" />
        <div className="absolute bottom-0 right-1/4 w-2 h-full bg-gradient-to-t from-yellow-500/50 to-transparent transform skew-x-12" />
      </div>

      <div className="relative z-10 p-8">
        {/* Header with Cross */}
        <motion.div
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-center mb-8"
        >
          {/* Cross Icon */}
          <div className="mb-4 flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-b from-yellow-300 to-yellow-600 blur-xl opacity-60" />
              <div className="relative w-16 h-20 bg-gradient-to-b from-yellow-400 via-yellow-500 to-yellow-700 rounded-sm shadow-2xl">
                <div className="absolute top-3 left-1/2 transform -translate-x-1/2 w-12 h-3 bg-gradient-to-b from-yellow-400 via-yellow-500 to-yellow-700 rounded-sm" />
              </div>
            </div>
          </div>

          {/* Youth Camp 2026 */}
          <p className="text-yellow-600 text-sm font-bold tracking-[0.3em] mb-2 uppercase">
            Youth Camp 2026
          </p>

          {/* Bible Games Title */}
          <h1 className="text-7xl font-black mb-4 tracking-tight">
            <span className="bg-gradient-to-b from-yellow-300 via-yellow-500 to-yellow-700 bg-clip-text text-transparent drop-shadow-[0_4px_20px_rgba(234,179,8,0.5)]" style={{
              textShadow: '0 0 40px rgba(234,179,8,0.3)',
            }}>
              BIBLE GAMES
            </span>
          </h1>

          {/* Bible Verse */}
          <p className="text-gray-400 text-sm italic mb-6 max-w-2xl mx-auto">
            "You will know the truth, and the truth will set you free." — John 8:32
          </p>

          {/* Leaderboard Title */}
          <div className="relative inline-block mb-2">
            <h2 className="text-5xl font-black tracking-wider">
              <span className="bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(56,189,248,0.5)]">
                LEADERBOARD
              </span>
            </h2>
            <div className="absolute -bottom-2 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-transparent" />
          </div>

          {/* Game Name */}
          {gameName && (
            <p className="text-yellow-500 text-lg font-semibold mt-4">
              {gameName}
            </p>
          )}
        </motion.div>

        {/* Rankings */}
        <div className="max-w-5xl mx-auto space-y-3 mt-8">
          <AnimatePresence mode="popLayout">
            {rankedTeams.slice(0, 10).map((team, index) => {
              const position = index + 1;
              const scorePercentage = maxScore > 0 ? (team.totalScore / maxScore) * 100 : 0;

              return (
                <motion.div
                  key={team.teamName}
                  layout
                  initial={{ opacity: 0, x: -100 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 100 }}
                  transition={{
                    layout: { duration: 0.5, type: 'spring', bounce: 0.2 },
                    opacity: { duration: 0.3 },
                    delay: index * 0.05,
                  }}
                  className="flex items-center gap-4 group"
                >
                  {/* Position Number */}
                  <div className="flex-shrink-0">
                    <div className={`
                      w-12 h-12 rounded-full flex items-center justify-center font-black text-2xl
                      ${position === 1 ? 'bg-gradient-to-br from-yellow-400 to-yellow-600 text-white shadow-[0_0_20px_rgba(234,179,8,0.6)]' :
                        position === 2 ? 'bg-gradient-to-br from-gray-300 to-gray-500 text-white shadow-lg' :
                        position === 3 ? 'bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-lg' :
                        'bg-gradient-to-br from-yellow-600 to-yellow-800 text-white shadow-lg'
                      }
                    `}>
                      {position}
                    </div>
                  </div>

                  {/* Team Name and Progress Bar */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1.5">
                      <span className="text-white font-bold text-xl tracking-wide">
                        {team.teamName}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="relative h-8 bg-gray-900/50 rounded-full overflow-hidden border border-gray-700/50">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${scorePercentage}%` }}
                        transition={{ duration: 1, ease: 'easeOut', delay: index * 0.05 }}
                        className={`absolute inset-y-0 left-0 bg-gradient-to-r ${getBarColor(index)} rounded-full`}
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
                      </motion.div>
                    </div>
                  </div>

                  {/* Score */}
                  <motion.div
                    key={team.totalScore}
                    initial={{ scale: 1.3 }}
                    animate={{ scale: 1 }}
                    className="flex-shrink-0 text-right min-w-[80px]"
                  >
                    <span className="text-white font-black text-3xl drop-shadow-lg">
                      {team.totalScore}
                    </span>
                  </motion.div>

                  {/* Trend Indicator (optional) */}
                  {team.questionsAnswered > 0 && index < 3 && Math.random() > 0.5 && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-shrink-0 flex items-center gap-1 text-green-400 min-w-[60px]"
                    >
                      <TrendingUp className="w-5 h-5" />
                      <span className="font-bold text-sm">+{marksPerQuestion}</span>
                    </motion.div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Bottom Icons */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="flex justify-center items-center gap-16 mt-12"
        >
          <Trophy className="w-20 h-20 text-yellow-500 drop-shadow-[0_0_30px_rgba(234,179,8,0.7)]" />
          <BookOpen className="w-20 h-20 text-yellow-600 drop-shadow-[0_0_30px_rgba(202,138,4,0.7)]" />
        </motion.div>

        {rankedTeams.length === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-20"
          >
            <Trophy className="w-24 h-24 text-yellow-500/30 mx-auto mb-4" />
            <p className="text-2xl text-gray-500 font-medium">
              Waiting for scores...
            </p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
