
import React, { useState, useEffect, useRef } from "react";
import { entities, auth, appLogs } from "@/api";
import * as aiService from "@/api/aiService";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Send, Bot, User, Sparkles, BookOpen, TrendingUp, 
  AlertCircle, Lightbulb, Target, Clock
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function AIAssistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeIntervention, setActiveIntervention] = useState(null);
  const messagesEndRef = useRef(null);

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ['marks'],
    queryFn: () => entities.Mark.list('-date'),
    initialData: [],
  });

  const { data: interventions = [] } = useQuery({
    queryKey: ['interventions'],
    queryFn: () => entities.AIIntervention.list('-created_date'),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments'],
    queryFn: () => entities.Assignment.list(),
    initialData: [],
  });

  useEffect(() => {
    // Check URL params for intervention context
    const urlParams = new URLSearchParams(window.location.search);
    const interventionId = urlParams.get('intervention');
    const subjectId = urlParams.get('subject');

    if (interventionId) {
      const intervention = interventions.find(i => i.id === interventionId);
      if (intervention) {
        setActiveIntervention(intervention);
        showInterventionHelp(intervention, subjectId);
      }
    } else {
      // Show proactive welcome message
      showProactiveWelcome();
    }
  }, [interventions]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const showProactiveWelcome = () => {
    // Check for unread interventions
    const unreadRisks = interventions.filter(i => 
      i.type === "risk_alert" && !i.is_read
    );

    const recentMotivation = interventions.find(i => 
      (i.type === "motivation" || i.type === "study_tip") && !i.is_dismissed
    );

    let welcomeMessage = "ðŸ‘‹ Hi! I'm your AI Study Assistant. I'm here to help you succeed academically.";

    if (unreadRisks.length > 0) {
      welcomeMessage += `\n\nâš ï¸ I noticed you have ${unreadRisks.length} subject${unreadRisks.length > 1 ? 's' : ''} that need attention. Would you like me to help you create an action plan?`;
    } else if (recentMotivation) {
      welcomeMessage += `\n\nâœ¨ ${recentMotivation.message}`;
    } else {
      welcomeMessage += "\n\nI can help you with:\nâ€¢ Study strategies and tips\nâ€¢ Understanding difficult concepts\nâ€¢ Creating study schedules\nâ€¢ Analyzing your performance\nâ€¢ Answering academic questions\n\nWhat would you like to discuss today?";
    }

    setMessages([{
      role: "assistant",
      content: welcomeMessage,
      timestamp: new Date()
    }]);
  };

  const showInterventionHelp = async (intervention, subjectId) => {
    const subject = subjects.find(s => s.id === subjectId);
    const subjectMarks = marks.filter(m => m.subject_id === subjectId);

    const contextMessage = `I've analyzed your performance in ${subject?.name || 'this subject'} and identified some concerns.\n\n${intervention.message}\n\nLet me help you create a detailed recovery plan. What specific areas are you struggling with most?`;

    setMessages([{
      role: "assistant",
      content: contextMessage,
      timestamp: new Date(),
      intervention: intervention
    }]);

    // Mark as read
    await entities.AIIntervention.update(intervention.id, { is_read: true });
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = {
      role: "user",
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      // Build context for AI
      const context = {
        subjects: subjects.map(s => ({ name: s.name, code: s.code, teacher: s.teacher })),
        recentMarks: marks.slice(0, 10).map(m => ({
          subject: subjects.find(s => s.id === m.subject_id)?.name,
          title: m.title,
          score: `${m.marks_obtained}/${m.max_marks}`,
          percentage: ((m.marks_obtained / m.max_marks) * 100).toFixed(1)
        })),
        pendingAssignments: assignments.filter(a => a.status !== "completed").map(a => ({
          subject: subjects.find(s => s.id === a.subject_id)?.name,
          title: a.title,
          due_date: a.due_date,
          priority: a.priority
        })),
        activeInterventions: interventions.filter(i => !i.is_dismissed && i.type === "risk_alert").map(i => ({
          subject: subjects.find(s => s.id === i.subject_id)?.name,
          severity: i.severity,
          message: i.message
        }))
      };

      const response = await aiService.chatWithStudyAssistant({
        context,
        messages: messages.slice(-5),
        input,
      });

      const assistantMessage = {
        role: "assistant",
        content: response,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage = {
        role: "assistant",
        content: "I apologize, but I encountered an error. Please try again or rephrase your question.",
        timestamp: new Date(),
        isError: true
      };
      setMessages(prev => [...prev, errorMessage]);
    }

    setIsLoading(false);
  };

  const handleQuickAction = async (action) => {
    setInput(action);
    setTimeout(() => handleSend(), 100);
  };

  const quickActions = [
    { label: "Create Study Plan", action: "Help me create a study plan for my weakest subjects", icon: Target },
    { label: "Generate Study Material", action: "Generate flashcards or a study guide for my upcoming exam", icon: BookOpen },
    { label: "Time Management", action: "Give me tips for better time management", icon: Clock },
    { label: "Analyze Performance", action: "Analyze my current academic performance", icon: TrendingUp }
  ];

  const unreadRisks = interventions.filter(i => 
    i.type === "risk_alert" && !i.is_read
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-cyan-50 p-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent mb-2">
            AI Study Assistant
          </h1>
          <p className="text-gray-600">Your personal academic mentor, powered by AI</p>
        </div>

        {/* Active Interventions Alert */}
        {unreadRisks.length > 0 && !activeIntervention && (
          <Alert className="mb-6 bg-orange-50 border-orange-300">
            <AlertCircle className="w-4 h-4 text-orange-600" />
            <AlertDescription>
              <span className="font-semibold">You have {unreadRisks.length} active performance alert{unreadRisks.length > 1 ? 's' : ''}.</span>
              {' '}Click on any alert below to get personalized help.
            </AlertDescription>
          </Alert>
        )}

        {/* Intervention Cards */}
        {unreadRisks.length > 0 && !activeIntervention && (
          <div className="mb-6 space-y-3">
            {unreadRisks.map(risk => (
              <Card 
                key={risk.id}
                className="cursor-pointer hover:shadow-lg transition-shadow border-2 border-orange-200 bg-gradient-to-r from-orange-50 to-red-50"
                onClick={() => {
                  setActiveIntervention(risk);
                  showInterventionHelp(risk, risk.subject_id);
                }}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-600 mt-1" />
                    <div className="flex-1">
                      <h3 className="font-bold text-red-900 mb-1">{risk.title}</h3>
                      <p className="text-sm text-red-800 mb-2">{risk.message}</p>
                      <Badge className="bg-red-200 text-red-900">
                        Click for Help
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Quick Actions */}
        {messages.length <= 1 && (
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Quick Actions</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {quickActions.map((qa, idx) => (
                <Button
                  key={idx}
                  variant="outline"
                  onClick={() => handleQuickAction(qa.action)}
                  className="h-auto flex-col gap-2 p-4 hover:bg-purple-50 hover:border-purple-300"
                >
                  <qa.icon className="w-5 h-5 text-purple-600" />
                  <span className="text-xs text-center">{qa.label}</span>
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Chat Area */}
        <Card className="mb-6 shadow-xl">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-blue-50">
            <CardTitle className="flex items-center gap-2">
              <Bot className="w-6 h-6 text-purple-600" />
              Chat with AI Assistant
              {activeIntervention && (
                <Badge className="bg-orange-200 text-orange-900 ml-2">
                  Intervention Mode
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {/* Messages */}
            <div className="h-[500px] overflow-y-auto p-6 space-y-4">
              <AnimatePresence>
                {messages.map((message, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      message.role === 'user' 
                        ? 'bg-gradient-to-br from-blue-500 to-purple-500' 
                        : 'bg-gradient-to-br from-purple-500 to-pink-500'
                    }`}>
                      {message.role === 'user' ? (
                        <User className="w-5 h-5 text-white" />
                      ) : (
                        <Sparkles className="w-5 h-5 text-white" />
                      )}
                    </div>
                    <div className={`flex-1 max-w-[80%] ${message.role === 'user' ? 'text-right' : ''}`}>
                      <div className={`inline-block p-4 rounded-2xl ${
                        message.role === 'user'
                          ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white'
                          : message.isError
                          ? 'bg-red-100 text-red-900 border border-red-300'
                          : 'bg-white border border-gray-200'
                      }`}>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">
                          {message.content}
                        </p>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 px-2">
                        {new Date(message.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex gap-3"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div className="bg-white border border-gray-200 rounded-2xl p-4">
                    <div className="flex gap-2">
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </motion.div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t p-4 bg-gray-50">
              <div className="flex gap-3">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
                  placeholder="Ask me anything about your studies..."
                  className="flex-1"
                  disabled={isLoading}
                />
                <Button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                <Lightbulb className="w-3 h-3 inline mr-1" />
                Tip: Be specific with your questions for better help!
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
