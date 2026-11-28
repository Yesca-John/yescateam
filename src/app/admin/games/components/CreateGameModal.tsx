// Create Game Modal
'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Plus } from 'lucide-react';

interface CreateGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGameCreated: (gameId: string) => void;
}

export function CreateGameModal({ isOpen, onClose, onGameCreated }: CreateGameModalProps) {
  const { user } = useAuth();
  const [gameName, setGameName] = useState('');
  const [marksPerQuestion, setMarksPerQuestion] = useState(10);
  const [totalQuestions, setTotalQuestions] = useState(20);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsCreating(true);

    try {
      const response = await fetch('/api/admin/games/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameName,
          marksPerQuestion,
          totalQuestions,
          createdBy: user?.email || 'admin',
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create game');
      }

      // Reset form
      setGameName('');
      setMarksPerQuestion(10);
      setTotalQuestions(20);
      
      onGameCreated(result.gameId);
      onClose();
    } catch (err) {
      console.error('Create game error:', err);
      setError(err instanceof Error ? err.message : 'Failed to create game');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Create New Game
          </DialogTitle>
          <DialogDescription>
            Set up a new Bible game for YC26 leaderboard
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="gameName">Game Name</Label>
            <Input
              id="gameName"
              value={gameName}
              onChange={(e) => setGameName(e.target.value)}
              placeholder="e.g., Bible Quiz Round 1"
              required
              minLength={3}
              maxLength={100}
              disabled={isCreating}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="marksPerQuestion">Marks Per Question</Label>
            <Input
              id="marksPerQuestion"
              type="number"
              value={marksPerQuestion}
              onChange={(e) => setMarksPerQuestion(parseInt(e.target.value) || 0)}
              placeholder="10"
              required
              min={1}
              max={100}
              disabled={isCreating}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="totalQuestions">Total Questions</Label>
            <Input
              id="totalQuestions"
              type="number"
              value={totalQuestions}
              onChange={(e) => setTotalQuestions(parseInt(e.target.value) || 0)}
              placeholder="20"
              required
              min={1}
              max={200}
              disabled={isCreating}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating}>
              {isCreating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Game'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
