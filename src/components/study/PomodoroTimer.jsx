
import React, { useState, useEffect, useRef } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Play, Pause, RotateCcw, Coffee, BookOpen } from "lucide-react";
import { format } from "date-fns";
import { awardPoints } from "../gamification/GamificationHooks";

export default function PomodoroTimer({ subjects, onSessionComplete }) {
  const [selectedSubject, setSelectedSubject] = useState("");
  const [duration, setDuration] = useState(25);
  const [timeLeft, setTimeLeft] = useState(duration * 60);
  const [isActive, setIsActive] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [sessions, setSessions] = useState(0);
  const [notes, setNotes] = useState("");
  
  const intervalRef = useRef(null);
  const startTimeRef = useRef(null);
  const totalTimeRef = useRef(0);

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      handleTimerComplete();
    }

    return () => clearInterval(intervalRef.current);
  }, [isActive, timeLeft]);

  const handleTimerComplete = async () => {
    setIsActive(false);
    
    if (!isBreak && selectedSubject) {
      const studyMinutes = Math.floor(totalTimeRef.current / 60);
      
      // Save session
      onSessionComplete({
        subject_id: selectedSubject,
        duration_minutes: studyMinutes,
        date: format(new Date(), 'yyyy-MM-dd'),
        type: "pomodoro",
        topics_covered: notes
      });

      // Award points
      const pointsEarned = Math.floor(studyMinutes / 5) * 10; // 10 points per 5 minutes
      await awardPoints(
        "study_session",
        pointsEarned,
        `Completed ${studyMinutes} min study session`,
        selectedSubject
      );

      setSessions(prev => prev + 1);
    }

    // Switch between work and break
    if (!isBreak) {
      setIsBreak(true);
      setTimeLeft(5 * 60); // 5 minute break
    } else {
      setIsBreak(false);
      setTimeLeft(duration * 60);
    }

    // Play notification sound (browser notification)
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(isBreak ? 'Break time is over!' : 'Great work! Time for a break!');
    }
  };

  const handleStart = () => {
    if (!selectedSubject && !isBreak) {
      alert("Please select a subject first!");
      return;
    }
    setIsActive(true);
    startTimeRef.current = Date.now();
  };

  const handlePause = () => {
    setIsActive(false);
    if (startTimeRef.current) {
      totalTimeRef.current += Math.floor((Date.now() - startTimeRef.current) / 1000);
    }
  };

  const handleReset = () => {
    setIsActive(false);
    setTimeLeft(duration * 60);
    setIsBreak(false);
    totalTimeRef.current = 0;
    setNotes("");
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercentage = ((duration * 60 - timeLeft) / (duration * 60)) * 100;

  return (
    <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
      <CardHeader>
        <CardTitle className="text-2xl font-bold flex items-center gap-2">
          {isBreak ? <Coffee className="w-6 h-6 text-orange-500" /> : <BookOpen className="w-6 h-6 text-purple-600" />}
          {isBreak ? "Break Time" : "Study Session"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Timer Display */}
        <div className="relative">
          <div className="w-64 h-64 mx-auto relative">
            <svg className="transform -rotate-90 w-64 h-64">
              <circle
                cx="128"
                cy="128"
                r="120"
                stroke="currentColor"
                strokeWidth="8"
                fill="transparent"
                className="text-slate-200"
              />
              <circle
                cx="128"
                cy="128"
                r="120"
                stroke="currentColor"
                strokeWidth="8"
                fill="transparent"
                strokeDasharray={`${2 * Math.PI * 120}`}
                strokeDashoffset={`${2 * Math.PI * 120 * (1 - progressPercentage / 100)}`}
                className={isBreak ? "text-orange-500" : "text-purple-600"}
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-6xl font-bold text-slate-900">
                {formatTime(timeLeft)}
              </div>
              <div className="text-sm text-slate-600 mt-2">
                {isBreak ? "Break" : `${duration} min session`}
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        {!isBreak && !isActive && (
          <>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map(subject => (
                      <SelectItem key={subject.id} value={subject.id}>
                        {subject.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Duration (minutes)</Label>
                <Select value={duration.toString()} onValueChange={(val) => {
                  const newDuration = parseInt(val);
                  setDuration(newDuration);
                  setTimeLeft(newDuration * 60);
                }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="25">25 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="45">45 minutes</SelectItem>
                    <SelectItem value="60">60 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Study Notes (Optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What are you studying today?"
                rows={3}
              />
            </div>
          </>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 justify-center">
          {!isActive ? (
            <Button
              onClick={handleStart}
              size="lg"
              className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 px-8"
            >
              <Play className="w-5 h-5 mr-2" />
              Start
            </Button>
          ) : (
            <Button
              onClick={handlePause}
              size="lg"
              variant="outline"
              className="px-8"
            >
              <Pause className="w-5 h-5 mr-2" />
              Pause
            </Button>
          )}
          <Button
            onClick={handleReset}
            size="lg"
            variant="outline"
          >
            <RotateCcw className="w-5 h-5 mr-2" />
            Reset
          </Button>
        </div>

        {/* Session Counter */}
        <div className="text-center p-4 rounded-lg bg-white/50">
          <p className="text-sm text-slate-600">Completed Sessions Today</p>
          <p className="text-3xl font-bold text-purple-700">{sessions}</p>
        </div>
      </CardContent>
    </Card>
  );
}