import React, { useEffect, useRef, useState } from "react";
import { entities } from "@/api";
import * as aiService from "@/api/aiService";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Send,
  Bot,
  User,
  Sparkles,
  BookOpen,
  TrendingUp,
  AlertCircle,
  Lightbulb,
  Target,
  Clock,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/lib/AuthContext";
import { buildSubjectRiskProfiles } from "@/lib/academicIntelligence";

function getCoachKey(email) {
  return `edutrackx_ai_coach_${email || "student"}`;
}

const STALE_FALLBACK_MARKERS = [
  "This feature is running in Supabase compatibility mode",
  "AI services are not configured yet",
];

function sanitizeMessages(savedMessages = []) {
  return savedMessages
    .filter((message) => {
      const content = String(message?.content || "");
      return !STALE_FALLBACK_MARKERS.some((marker) => content.includes(marker));
    })
    .map((message) => ({
      ...message,
      content: String(message?.content || "")
        .replace(/Ã°Å¸â€˜â€¹/g, "Hi")
        .replace(/Ã¢Å¡Â Ã¯Â¸Â/g, "I noticed")
        .replace(/Ã¢Å“Â¨/g, "")
        .replace(/Ã¢â‚¬Â¢/g, "-"),
      timestamp: message?.timestamp || new Date().toISOString(),
    }))
    .filter((message) => String(message.content || "").trim().length > 0);
}

export default function AIAssistant() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeIntervention, setActiveIntervention] = useState(null);
  const [coachMemory, setCoachMemory] = useState(null);
  const messagesEndRef = useRef(null);

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ["marks"],
    queryFn: () => entities.Mark.list("-date"),
    initialData: [],
  });

  const { data: interventions = [] } = useQuery({
    queryKey: ["interventions"],
    queryFn: () => entities.AIIntervention.list("-created_date"),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments"],
    queryFn: () => entities.Assignment.list(),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ["study-sessions"],
    queryFn: () => entities.StudySession.list("-date"),
    initialData: [],
  });

  const coachProfiles = buildSubjectRiskProfiles({
    subjects,
    marks,
    attendance: [],
    studySessions,
    assignments,
    assignmentSubmissions: [],
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedCoachState = window.localStorage.getItem(getCoachKey(user?.email));
    const parsedCoachState = storedCoachState ? JSON.parse(storedCoachState) : null;
    const cleanedMessages = sanitizeMessages(parsedCoachState?.messages || []);
    const normalizedCoachState = parsedCoachState
      ? {
          ...parsedCoachState,
          messages: cleanedMessages,
        }
      : null;

    setCoachMemory(normalizedCoachState);

    if (normalizedCoachState?.messages?.length) {
      setMessages(normalizedCoachState.messages);
      window.localStorage.setItem(getCoachKey(user?.email), JSON.stringify(normalizedCoachState));
      return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const interventionId = urlParams.get("intervention");
    const subjectId = urlParams.get("subject");

    if (interventionId) {
      const intervention = interventions.find((item) => item.id === interventionId);
      if (intervention) {
        setActiveIntervention(intervention);
        showInterventionHelp(intervention, subjectId);
      }
    } else {
      showProactiveWelcome();
    }
  }, [interventions, user?.email]);

  useEffect(() => {
    if (!user?.email || messages.length === 0 || typeof window === "undefined") return;

    const schedulerPlan = window.localStorage.getItem(`edutrackx_exam_scheduler_plan_${user.email}`);
    const coachState = {
      updatedAt: new Date().toISOString(),
      messages: sanitizeMessages(messages.slice(-20)),
      weakSubjects: coachProfiles.slice(0, 3).map((profile) => ({
        name: profile.subject.name,
        dangerScore: Math.round(profile.dangerScore),
      })),
      savedPlan: schedulerPlan ? JSON.parse(schedulerPlan) : null,
    };

    window.localStorage.setItem(getCoachKey(user.email), JSON.stringify(coachState));
    setCoachMemory(coachState);
  }, [coachProfiles, messages, user?.email]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const showProactiveWelcome = () => {
    const unreadRisks = interventions.filter(
      (intervention) => intervention.type === "risk_alert" && !intervention.is_read
    );
    const recentMotivation = interventions.find(
      (intervention) =>
        (intervention.type === "motivation" || intervention.type === "study_tip") && !intervention.is_dismissed
    );

    let welcomeMessage = "Hi! I'm your AI Study Assistant. I'm here to help you succeed academically.";

    if (unreadRisks.length > 0) {
      welcomeMessage += `\n\nI noticed you have ${unreadRisks.length} subject${unreadRisks.length > 1 ? "s" : ""} that need attention. Would you like me to help you create an action plan?`;
    } else if (recentMotivation) {
      welcomeMessage += `\n\n${recentMotivation.message}`;
    } else {
      welcomeMessage +=
        "\n\nI can help you with:\n- Study strategies and tips\n- Understanding difficult concepts\n- Creating study schedules\n- Analyzing your performance\n- Answering academic questions\n\nWhat would you like to discuss today?";
    }

    setMessages([
      {
        role: "assistant",
        content: welcomeMessage,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  const showInterventionHelp = async (intervention, subjectId) => {
    const subject = subjects.find((item) => item.id === subjectId);
    const contextMessage = `I've analyzed your performance in ${subject?.name || "this subject"} and identified some concerns.\n\n${intervention.message}\n\nLet me help you create a detailed recovery plan. What specific areas are you struggling with most?`;

    setMessages([
      {
        role: "assistant",
        content: contextMessage,
        timestamp: new Date().toISOString(),
        intervention,
      },
    ]);

    await entities.AIIntervention.update(intervention.id, { is_read: true });
  };

  const sendPrompt = async (promptText) => {
    if (!promptText.trim() || isLoading) return;

    const userMessage = {
      role: "user",
      content: promptText,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const context = {
        subjects: subjects.map((subject) => ({
          name: subject.name,
          code: subject.code,
          teacher: subject.teacher,
        })),
        recentMarks: marks.slice(0, 10).map((mark) => ({
          subject: subjects.find((subject) => subject.id === mark.subject_id)?.name,
          title: mark.title,
          score: `${mark.marks_obtained}/${mark.max_marks}`,
          percentage: ((mark.marks_obtained / mark.max_marks) * 100).toFixed(1),
        })),
        pendingAssignments: assignments
          .filter((assignment) => assignment.status !== "completed")
          .map((assignment) => ({
            subject: subjects.find((subject) => subject.id === assignment.subject_id)?.name,
            title: assignment.title,
            due_date: assignment.due_date,
            priority: assignment.priority,
          })),
        activeInterventions: interventions
          .filter((intervention) => !intervention.is_dismissed && intervention.type === "risk_alert")
          .map((intervention) => ({
            subject: subjects.find((subject) => subject.id === intervention.subject_id)?.name,
            severity: intervention.severity,
            message: intervention.message,
          })),
        weakSubjects: coachProfiles.slice(0, 3).map((profile) => ({
          subject: profile.subject.name,
          dangerScore: Math.round(profile.dangerScore),
          predictedFinal: Number(profile.predictedFinal.toFixed(1)),
          nextExam: profile.nextExam?.title || null,
          daysUntilExam: profile.nextExam?.daysUntil ?? null,
        })),
        savedRevisionPlanDate: coachMemory?.savedPlan?.generatedAt || null,
      };

      const response = await aiService.chatWithStudyAssistant({
        context,
        messages: messages.slice(-5),
        input: promptText,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: response,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "I apologize, but I encountered an error. Please try again or rephrase your question.",
          timestamp: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    await sendPrompt(input);
  };

  const handleQuickAction = (action) => {
    sendPrompt(action);
  };

  const quickActions = [
    { label: "Create Study Plan", action: "Help me create a study plan for my weakest subjects", icon: Target },
    { label: "Generate Study Material", action: "Generate flashcards or a study guide for my upcoming exam", icon: BookOpen },
    { label: "Time Management", action: "Give me tips for better time management", icon: Clock },
    { label: "Analyze Performance", action: "Analyze my current academic performance", icon: TrendingUp },
  ];

  const unreadRisks = interventions.filter(
    (intervention) => intervention.type === "risk_alert" && !intervention.is_read
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-cyan-50 p-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <h1 className="mb-2 bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-3xl font-bold text-transparent">
            AI Study Assistant
          </h1>
          <p className="text-gray-600">Your personal academic mentor, powered by AI</p>
        </div>

        {unreadRisks.length > 0 && !activeIntervention ? (
          <Alert className="mb-6 border-orange-300 bg-orange-50">
            <AlertCircle className="h-4 w-4 text-orange-600" />
            <AlertDescription>
              <span className="font-semibold">
                You have {unreadRisks.length} active performance alert{unreadRisks.length > 1 ? "s" : ""}.
              </span>{" "}
              Click on any alert below to get personalized help.
            </AlertDescription>
          </Alert>
        ) : null}

        {unreadRisks.length > 0 && !activeIntervention ? (
          <div className="mb-6 space-y-3">
            {unreadRisks.map((risk) => (
              <Card
                key={risk.id}
                className="cursor-pointer border-2 border-orange-200 bg-gradient-to-r from-orange-50 to-red-50 transition-shadow hover:shadow-lg"
                onClick={() => {
                  setActiveIntervention(risk);
                  showInterventionHelp(risk, risk.subject_id);
                }}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-1 h-5 w-5 text-red-600" />
                    <div className="flex-1">
                      <h3 className="mb-1 font-bold text-red-900">{risk.title}</h3>
                      <p className="mb-2 text-sm text-red-800">{risk.message}</p>
                      <Badge className="bg-red-200 text-red-900">Click for Help</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : null}

        {messages.length <= 1 ? (
          <div className="mb-6">
            <h3 className="mb-3 text-sm font-semibold text-gray-700">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {quickActions.map((quickAction) => (
                <Button
                  key={quickAction.label}
                  variant="outline"
                  onClick={() => handleQuickAction(quickAction.action)}
                  className="h-auto flex-col gap-2 p-4 hover:border-purple-300 hover:bg-purple-50"
                >
                  <quickAction.icon className="h-5 w-5 text-purple-600" />
                  <span className="text-center text-xs">{quickAction.label}</span>
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        <Card className="mb-6 border-blue-100 bg-white/80">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bot className="h-5 w-5 text-blue-600" />
              Coach Memory
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Remembered chats</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{coachMemory?.messages?.length || 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Tracked weak subjects</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {coachMemory?.weakSubjects?.length ? (
                  coachMemory.weakSubjects.map((subject) => (
                    <Badge key={subject.name} className="bg-amber-100 text-amber-700">
                      {subject.name} {subject.dangerScore}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-slate-500">No risks stored yet</span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Saved revision plan</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {coachMemory?.savedPlan?.generatedAt
                  ? `Updated ${new Date(coachMemory.savedPlan.generatedAt).toLocaleDateString()}`
                  : "No saved planner yet"}
              </p>
              {coachMemory?.savedPlan?.weeklyGoal ? (
                <p className="mt-2 text-sm text-slate-600">{coachMemory.savedPlan.weeklyGoal}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6 shadow-xl">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-blue-50">
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-6 w-6 text-purple-600" />
              Chat with AI Assistant
              {activeIntervention ? (
                <Badge className="ml-2 bg-orange-200 text-orange-900">Intervention Mode</Badge>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="h-[500px] overflow-y-auto p-6 space-y-4">
              <AnimatePresence>
                {messages.map((message, index) => (
                  <motion.div
                    key={`${message.timestamp}-${index}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`flex gap-3 ${message.role === "user" ? "flex-row-reverse" : ""}`}
                  >
                    <div
                      className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${
                        message.role === "user"
                          ? "bg-gradient-to-br from-blue-500 to-purple-500"
                          : "bg-gradient-to-br from-purple-500 to-pink-500"
                      }`}
                    >
                      {message.role === "user" ? (
                        <User className="h-5 w-5 text-white" />
                      ) : (
                        <Sparkles className="h-5 w-5 text-white" />
                      )}
                    </div>
                    <div className={`flex-1 max-w-[80%] ${message.role === "user" ? "text-right" : ""}`}>
                      <div
                        className={`inline-block rounded-2xl p-4 ${
                          message.role === "user"
                            ? "bg-gradient-to-r from-blue-500 to-purple-500 text-white"
                            : message.isError
                              ? "border border-red-300 bg-red-100 text-red-900"
                              : "border border-gray-200 bg-white"
                        }`}
                      >
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
                      </div>
                      <p className="mt-1 px-2 text-xs text-gray-500">
                        {new Date(message.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {isLoading ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 to-pink-500">
                    <Sparkles className="h-5 w-5 text-white" />
                  </div>
                  <div className="rounded-2xl border border-gray-200 bg-white p-4">
                    <div className="flex gap-2">
                      <div className="h-2 w-2 animate-bounce rounded-full bg-purple-500" style={{ animationDelay: "0ms" }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-purple-500" style={{ animationDelay: "150ms" }} />
                      <div className="h-2 w-2 animate-bounce rounded-full bg-purple-500" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </motion.div>
              ) : null}

              <div ref={messagesEndRef} />
            </div>

            <div className="border-t bg-gray-50 p-4">
              <div className="flex gap-3">
                <Input
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Ask me anything about your studies..."
                  className="flex-1"
                  disabled={isLoading}
                />
                <Button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                <Lightbulb className="mr-1 inline h-3 w-3" />
                Tip: Be specific with your questions for better help!
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
