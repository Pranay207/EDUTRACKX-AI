import React, { useState } from "react";
import * as aiService from "@/api/aiService";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brain, Sparkles, Loader2, Calendar, BookOpen, Target } from "lucide-react";

export default function AIStudyPlan({ subjects, marks, studySessions }) {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const generatePlan = async () => {
    setLoading(true);
    setError(null);
    try {
      // Prepare performance data
      const subjectPerformance = subjects.map(subject => {
        const subjectMarks = marks.filter(m => m.subject_id === subject.id);
        const avg = subjectMarks.length > 0
          ? subjectMarks.reduce((sum, m) => sum + (m.marks_obtained / m.max_marks) * 100, 0) / subjectMarks.length
          : 0;
        
        const studyTime = studySessions
          .filter(s => s.subject_id === subject.id)
          .reduce((sum, s) => sum + s.duration_minutes, 0);

        return {
          name: subject.name,
          code: subject.code,
          credits: subject.credits,
          average: avg.toFixed(1),
          studyHours: (studyTime / 60).toFixed(1),
          recentMarks: subjectMarks.slice(0, 3).map(m => 
            ((m.marks_obtained / m.max_marks) * 100).toFixed(1)
          )
        };
      });

      const result = await aiService.generateStudyRecommendations({
        subjects: subjectPerformance,
      });

      // InvokeLLM returns the parsed JSON directly
      setPlan(result);
    } catch (error) {
      console.error("Error generating study plan:", error);
      setError("Failed to generate study plan. Please try again.");
    }
    setLoading(false);
  };

  const priorityColors = {
    high: "bg-red-100 text-red-700 border-red-200",
    medium: "bg-yellow-100 text-yellow-700 border-yellow-200",
    low: "bg-green-100 text-green-700 border-green-200"
  };

  return (
    <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
      <CardHeader>
        <CardTitle className="text-2xl font-bold flex items-center gap-2">
          <Brain className="w-6 h-6 text-purple-600" />
          AI-Generated Study Plan
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!plan && !loading && !error && (
          <div className="text-center py-12">
            <Sparkles className="w-16 h-16 mx-auto mb-4 text-purple-600" />
            <h3 className="text-xl font-semibold text-slate-900 mb-2">
              Get Your Personalized Study Plan
            </h3>
            <p className="text-slate-600 mb-6">
              Our AI will analyze your performance and create a custom weekly study schedule
            </p>
            <Button
              onClick={generatePlan}
              size="lg"
              className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
            >
              <Brain className="w-5 h-5 mr-2" />
              Generate Study Plan
            </Button>
          </div>
        )}

        {loading && (
          <div className="text-center py-12">
            <Loader2 className="w-12 h-12 mx-auto mb-4 text-purple-600 animate-spin" />
            <p className="text-slate-600">Creating your personalized study plan...</p>
          </div>
        )}

        {error && (
          <div className="text-center py-8">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={generatePlan}>
              Try Again
            </Button>
          </div>
        )}

        {plan && (
          <div className="space-y-6">
            {/* Weekly Goal */}
            <div className="p-6 rounded-xl bg-gradient-to-r from-purple-100 to-blue-100 border border-purple-200">
              <div className="flex items-start gap-3">
                <Target className="w-6 h-6 text-purple-700 flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-bold text-lg text-purple-900 mb-2">Weekly Goal</h3>
                  <p className="text-purple-800">{plan.weeklyGoal}</p>
                  <Badge variant="secondary" className="mt-2 bg-purple-200 text-purple-800">
                    {plan.totalHoursRecommended} hours recommended
                  </Badge>
                </div>
              </div>
            </div>

            {/* Daily Plans */}
            <div className="space-y-4">
              <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Weekly Schedule
              </h3>
              {plan.dailyPlans?.map((day, idx) => (
                <Card key={idx} className="bg-white border-slate-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">{day.day}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {day.sessions?.map((session, sidx) => {
                        const subject = subjects.find(s => s.name === session.subject);
                        return (
                          <div 
                            key={sidx}
                            className="p-4 rounded-lg border-l-4 bg-slate-50"
                            style={{ borderLeftColor: subject?.color || '#3B82F6' }}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <BookOpen className="w-4 h-4 text-slate-600" />
                                <span className="font-semibold text-slate-900">{session.subject}</span>
                              </div>
                              <Badge variant="outline" className={priorityColors[session.priority] || priorityColors.medium}>
                                {session.priority} priority
                              </Badge>
                            </div>
                            <div className="text-sm space-y-1 text-slate-600">
                              <p><strong>Time:</strong> {session.time}</p>
                              <p><strong>Duration:</strong> {session.duration} minutes</p>
                              <p><strong>Focus:</strong> {session.focus}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Tips */}
            {plan.tips && plan.tips.length > 0 && (
              <Card className="bg-white border-blue-200">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-blue-600" />
                    Study Tips
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {plan.tips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                        <span className="text-blue-600 font-bold">â€¢</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            <Button
              onClick={generatePlan}
              variant="outline"
              className="w-full"
              disabled={loading}
            >
              <Brain className="w-4 h-4 mr-2" />
              Regenerate Plan
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
