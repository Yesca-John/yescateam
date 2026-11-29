// Game Utility Functions

export function generateGameId(): string {
  return `game_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export function validateGameName(name: string): boolean {
  return name.trim().length >= 3 && name.trim().length <= 100;
}

export function validateMarksPerQuestion(marks: number): boolean {
  return marks > 0 && marks <= 100 && Number.isInteger(marks);
}

export function validateTotalQuestions(total: number): boolean {
  return total > 0 && total <= 200 && Number.isInteger(total);
}

export function validateQuestionNumber(questionNumber: number, totalQuestions: number): boolean {
  return questionNumber >= 1 && questionNumber <= totalQuestions && Number.isInteger(questionNumber);
}
