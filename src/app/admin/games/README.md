# Bible Games Leaderboard System

## Overview
Real-time Bible quiz game scoring system for YESCA Youth Camp 2026 with 30 teams.

## Components

### Page Components
- **page.tsx** - Main games page with tab navigation
- **GamesTab.tsx** - Score management interface (admin)
- **LeaderboardsTab.tsx** - Live rankings view

### UI Components
- **CreateGameModal.tsx** - Dialog for creating new games
- **TeamScoreGrid.tsx** - 30-team button grid for scoring
- **QuestionNavigator.tsx** - Question navigation controls
- **LiveLeaderboard.tsx** - Animated ranking display

## API Routes
Located in `/api/admin/games/`:
- **create/route.ts** - Create new game + initialize teams
- **update-score/route.ts** - Award points (transaction-based)
- **update-question/route.ts** - Change current question
- **end-game/route.ts** - Finalize game

## Data Structure
```
camps/yc26/games/{gameId}/
  ├── Game document (name, marks, questions, status)
  └── teams/{teamName}/
      ├── Team document (score, questionsAnswered)
      └── answers/{questionNumber}/
          └── Answer document (score, timestamp)
```

## Features
- ✅ Real-time updates (onSnapshot)
- ✅ Atomic score updates (transactions)
- ✅ Animated rankings (Framer Motion)
- ✅ 30 Biblical team names (Genesis-Malachi)
- ✅ Admin-only access control
- ✅ Public leaderboard viewing

## Usage
1. Navigate to `/admin/games`
2. Create a new game (Games tab)
3. Click teams to award points
4. View live rankings (Leaderboards tab)
5. End game when finished

## Documentation
See [BIBLE_GAMES_USER_GUIDE.md](../../../../docs/BIBLE_GAMES_USER_GUIDE.md) for detailed usage instructions.

## Type Definitions
See [src/types/games.ts](../../../types/games.ts) for TypeScript interfaces.
