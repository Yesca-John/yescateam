$code = @"
import React, { useState, useEffect } from 'react';

export default function TimeTrackerDemo() {
  const [isRunning, setIsRunning] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRunning) {
      interval = setInterval(() => {
        if (startTime) {
          setElapsedTime(Date.now() - startTime.getTime());
        }
      }, 1000);
    } else {
      if (interval) clearInterval(interval);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, startTime]);

  const handleStart = () => {
    const now = new Date();
    setStartTime(now);
    setIsRunning(true);
    setLogs(prev => [...prev, `Start: ${now.toISOString()} - Type: start`]);
  };

  const handleStop = () => {
    const now = new Date();
    setIsRunning(false);
    setLogs(prev => [...prev, `Stop: ${now.toISOString()} - Type: stop - Elapsed: ${elapsedTime}ms`]);
    setElapsedTime(0);
    setStartTime(null);
  };

  return (
    <div>
      <h1>Time Tracker Demo</h1>
      <p>Elapsed Time: {Math.floor(elapsedTime / 1000)} seconds</p>
      <button onClick={handleStart} disabled={isRunning}>Start</button>
      <button onClick={handleStop} disabled={!isRunning}>Stop</button>
      <h2>Logs</h2>
      <ul>
        {logs.map((log, index) => <li key={index}>{log}</li>)}
      </ul>
    </div>
  );
}
"@

for ($i = 1; $i -le 120; $i++) {
    $code | Out-File -FilePath "d:\WORK\YESCA\yescateam\src\app\(test)\demo\page.tsx" -Encoding UTF8
    Start-Sleep -Seconds 15
    "" | Out-File -FilePath "d:\WORK\YESCA\yescateam\src\app\(test)\demo\page.tsx" -Encoding UTF8
    Start-Sleep -Seconds 15
}