// Question Navigator Component
'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface QuestionNavigatorProps {
  currentQuestion: number;
  totalQuestions: number;
  onQuestionChange: (questionNumber: number) => void;
  disabled?: boolean;
}

export function QuestionNavigator({
  currentQuestion,
  totalQuestions,
  onQuestionChange,
  disabled,
}: QuestionNavigatorProps) {
  const handlePrevious = () => {
    if (currentQuestion > 1) {
      onQuestionChange(currentQuestion - 1);
    }
  };

  const handleNext = () => {
    if (currentQuestion < totalQuestions) {
      onQuestionChange(currentQuestion + 1);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value);
    if (value >= 1 && value <= totalQuestions) {
      onQuestionChange(value);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <Button
        onClick={handlePrevious}
        disabled={disabled || currentQuestion === 1}
        variant="outline"
        size="sm"
      >
        <ChevronLeft className="w-4 h-4" />
      </Button>

      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-gray-600">Question</span>
        <Input
          type="number"
          value={currentQuestion}
          onChange={handleInputChange}
          disabled={disabled}
          min={1}
          max={totalQuestions}
          className="w-16 text-center"
        />
        <span className="text-sm text-gray-500">/ {totalQuestions}</span>
      </div>

      <Button
        onClick={handleNext}
        disabled={disabled || currentQuestion === totalQuestions}
        variant="outline"
        size="sm"
      >
        <ChevronRight className="w-4 h-4" />
      </Button>
    </div>
  );
}
