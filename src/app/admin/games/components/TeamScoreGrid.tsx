// Team Score Grid Component
'use client';

import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { TeamScore } from '@/types/games';

interface TeamScoreGridProps {
  teams: TeamScore[];
  onTeamClick: (teamName: string) => void;
  marksPerQuestion: number;
  disabled?: boolean;
}

export function TeamScoreGrid({ teams, onTeamClick, marksPerQuestion, disabled }: TeamScoreGridProps) {
  const getTeamColor = (index: number) => {
    const colors = [
      'from-blue-500 to-blue-600',
      'from-purple-500 to-purple-600',
      'from-pink-500 to-pink-600',
      'from-red-500 to-red-600',
      'from-orange-500 to-orange-600',
      'from-yellow-500 to-yellow-600',
      'from-green-500 to-green-600',
      'from-teal-500 to-teal-600',
      'from-cyan-500 to-cyan-600',
      'from-indigo-500 to-indigo-600',
    ];
    return colors[index % colors.length];
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Click team to award {marksPerQuestion} points</p>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Trophy className="w-4 h-4" />
          <span>{teams.length} Teams</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {teams.map((team, index) => (
          <motion.button
            key={team.teamName}
            onClick={() => !disabled && onTeamClick(team.teamName)}
            disabled={disabled}
            whileHover={{ scale: disabled ? 1 : 1.05 }}
            whileTap={{ scale: disabled ? 1 : 0.95 }}
            className={`relative p-4 rounded-xl bg-linear-to-br ${getTeamColor(index)} text-white shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <div className="text-center">
              <p className="font-semibold text-sm mb-1 line-clamp-2">{team.teamName}</p>
              <p className="text-2xl font-bold">{team.totalScore}</p>
              <p className="text-xs opacity-90 mt-1">
                {team.questionsAnswered} answered
              </p>
            </div>
            
            {/* Pulse animation on hover */}
            {!disabled && (
              <motion.div
                className="absolute inset-0 rounded-xl bg-white opacity-0"
                whileHover={{ opacity: 0.1 }}
                transition={{ duration: 0.2 }}
              />
            )}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
