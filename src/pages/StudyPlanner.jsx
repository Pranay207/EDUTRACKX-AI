import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Timer, Brain, TrendingUp } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PomodoroTimer from "../components/study/PomodoroTimer";
import StudySessionForm from "../components/study/StudySessionForm";
import StudyStats from "../components/study/StudyStats";
import AIStudyPlan from "../components/study/AIStudyPlan";
import VoiceStudyJournal from "../components/study/VoiceStudyJournal";
import BurnoutDetector from "../components/study/BurnoutDetector";

export default function StudyPlanner() {
  const [activeTab, setActiveTab] = useState("timer");
  const [showSessionForm, setShowSessionForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ['study-sessions'],
    queryFn: () => entities.StudySession.list('-date'),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ['marks'],
    queryFn: () => entities.Mark.list('-date'),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments'],
    queryFn: () => entities.Assignment.list('-due_date'),
    initialData: [],
  });

  const { data: assignmentSubmissions = [] } = useQuery({
    queryKey: ['assignment-submissions'],
    queryFn: () => entities.AssignmentSubmission.list('-submitted_at'),
    initialData: [],
  });

  const saveSessionMutation = useMutation({
    mutationFn: (data) => entities.StudySession.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-sessions'] });
    },
  });

  const handleSessionComplete = (sessionData) => {
    saveSessionMutation.mutate(sessionData);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Study Planner</h1>
          <p className="text-slate-600 mt-1">Plan your study sessions and track productivity</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => setShowSessionForm(true)}
            variant="outline"
            className="border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Log Study Session
          </Button>
          <Button
            onClick={() => setActiveTab("plan")}
            variant="outline"
            className="border-purple-300 text-purple-700 hover:bg-purple-50"
          >
            <Brain className="w-4 h-4 mr-2" />
            Generate AI Study Plan
          </Button>
        </div>
      </div>

      {/* Tab Navigation */}
      <Card className="p-4 bg-white/80 backdrop-blur-sm border-slate-200">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="timer">
              <Timer className="w-4 h-4 mr-2" />
              Pomodoro Timer
            </TabsTrigger>
            <TabsTrigger value="stats">
              <TrendingUp className="w-4 h-4 mr-2" />
              Statistics
            </TabsTrigger>
            <TabsTrigger value="plan">
              <Brain className="w-4 h-4 mr-2" />
              AI Study Plan
            </TabsTrigger>
            <TabsTrigger value="voice">
              <Brain className="w-4 h-4 mr-2" />
              Voice Journal
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </Card>

      <BurnoutDetector studySessions={studySessions} />

      {/* Content */}
      {activeTab === "timer" && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <PomodoroTimer 
              subjects={subjects}
              onSessionComplete={handleSessionComplete}
            />
          </div>
          <div>
            <StudyStats studySessions={studySessions} subjects={subjects} mode="compact" />
          </div>
        </div>
      )}

      {activeTab === "stats" && (
        <StudyStats studySessions={studySessions} subjects={subjects} mode="full" />
      )}

      {activeTab === "plan" && (
        <AIStudyPlan 
          subjects={subjects}
          marks={marks}
          studySessions={studySessions}
          assignments={assignments}
          assignmentSubmissions={assignmentSubmissions}
        />
      )}

      {activeTab === "voice" && (
        <VoiceStudyJournal
          subjects={subjects}
          studySessions={studySessions}
        />
      )}

      {/* Session Form Modal */}
      {showSessionForm && (
        <StudySessionForm
          subjects={subjects}
          onClose={() => setShowSessionForm(false)}
        />
      )}
    </div>
  );
}
