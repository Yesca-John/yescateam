'use client';
import { useEffect, useState } from 'react';
import { campTimeLeft } from '@/lib/camps/yc27';

export function useCampCountdown() {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  useEffect(() => {
    const update = () => setTimeLeft(campTimeLeft(Date.now()));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  return timeLeft;
}
