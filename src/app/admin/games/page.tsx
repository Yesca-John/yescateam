// Bible Games Leaderboard - Main Page
'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GamesTab } from './components/GamesTab';
import { LeaderboardsTab } from './components/LeaderboardsTab';
import { Trophy, GamepadIcon } from 'lucide-react';

export default function BibleGamesPage() {
  const [activeTab, setActiveTab] = useState('games');

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 flex items-center gap-3">
            <GamepadIcon className="w-10 h-10 text-blue-600" />
            Bible Games Leaderboard
          </h1>
          <p className="text-gray-600 mt-2">
            Manage and view live scores for YESCA Youth Camp 2026 Bible games
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="games" className="flex items-center gap-2">
              <GamepadIcon className="w-4 h-4" />
              Games
            </TabsTrigger>
            <TabsTrigger value="leaderboards" className="flex items-center gap-2">
              <Trophy className="w-4 h-4" />
              Leaderboards
            </TabsTrigger>
          </TabsList>

          <TabsContent value="games" className="mt-6">
            <GamesTab />
          </TabsContent>

          <TabsContent value="leaderboards" className="mt-6">
            <LeaderboardsTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
