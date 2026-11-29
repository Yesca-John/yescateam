// Bible Games Leaderboard Types

export interface Game {
  gameId: string;
  gameName: string;
  marksPerQuestion: number;
  currentQuestion: number;
  totalQuestions: number;
  status: 'active' | 'completed' | 'paused';
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface TeamScore {
  teamName: string;
  totalScore: number;
  questionsAnswered: number;
  lastUpdated: string;
}

export interface QuestionScore {
  questionNumber: number;
  score: number;
  timestamp: string;
  recordedBy: string;
}

export const TEAM_NAMES = [
  'Team Genesis',
  'Team Exodus',
  'Team Numbers',
  'Team Joshua',
  'Team Judges',
  'Team Ruth',
  'Team Samuel',
  'Team Kings',
  'Team Chronicles',
  'Team Ezra',
  'Team Nehemiah',
  'Team Esther',
  'Team Job',
  'Team Psalms',
  'Team Proverbs',
  'Team Solomon',
  'Team Isaiah',
  'Team Jeremiah',
  'Team Ezekiel',
  'Team Daniel',
  'Team Hosea',
  'Team Joel',
  'Team Amos',
  'Team Obadiah',
  'Team Jonah',
  'Team Micah',
  'Team Habakkuk',
  'Team Haggai',
  'Team Zechariah',
  'Team Malachi',
] as const;

export type TeamName = typeof TEAM_NAMES[number];
