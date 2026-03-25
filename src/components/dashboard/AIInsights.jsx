import React, { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Brain, Sparkles, TrendingUp, Target, BookOpen, Loader2 } from "lucide-react";
import * as aiService from "@/api/aiService";

export default function AIInsights({ subjects, marks, studySessions }) {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const generateInsights = async () => {
    setLoading(true);
    setError(null);
    try {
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
          average: avg.toFixed(1),
          assessments: subjectMarks.length,
          studyHours: (studyTime / 60).toFixed(1)
        };
      });

      const result = await aiService.analyzeAcademicPerformance({
        subjects: subjectPerformance,
      });

      // InvokeLLM returns the parsed JSON directly, not in an output property
      setInsights(result);
    } catch (error) {
      console.error("Error generating insights:", error);
      setError("Failed to generate insights. Please try again.");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (subjects.length > 0 && marks.length > 0) {
      generateInsights();
    }
  }, []);

  return (
    <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Brain className="w-5 h-5 text-purple-600" />
          AI Performance Insights
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-purple-600 mb-3" />
            <p className="text-sm text-slate-600">Analyzing your performance...</p>
          </div>
        ) : error ? (
          <div className="text-center py-8">
            <p className="text-sm text-red-600 mb-3">{error}</p>
            <Button size="sm" onClick={generateInsights}>
              Try Again
            </Button>
          </div>
        ) : insights ? (
          <div className="space-y-4">
            {/* Strengths */}
            {insights.strengths && insights.strengths.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-4 h-4 text-green-600" />
                  <h4 className="font-semibold text-sm text-slate-900">Strengths</h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  {insights.strengths.map((strength, idx) => (
                    <Badge key={idx} variant="secondary" className="bg-green-100 text-green-700 border-0">
                      {strength}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Areas for Improvement */}
            {insights.improvements && insights.improvements.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Target className="w-4 h-4 text-orange-600" />
                  <h4 className="font-semibold text-sm text-slate-900">Focus Areas</h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  {insights.improvements.map((improvement, idx) => (
                    <Badge key={idx} variant="secondary" className="bg-orange-100 text-orange-700 border-0">
                      {improvement}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {insights.recommendations && insights.recommendations.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  <h4 className="font-semibold text-sm text-slate-900">Recommendations</h4>
                </div>
                <ul className="space-y-2">
                  {insights.recommendations.map((rec, idx) => (
                    <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Motivation */}
            {insights.motivation && (
              <div className="p-4 rounded-lg bg-gradient-to-r from-purple-100 to-blue-100 border border-purple-200">
                <p className="text-sm text-slate-700 italic">"{insights.motivation}"</p>
              </div>
            )}

            <Button 
              variant="outline" 
              size="sm" 
              onClick={generateInsights}
              className="w-full mt-2"
            >
              <Brain className="w-4 h-4 mr-2" />
              Refresh Insights
            </Button>
          </div>
        ) : (
          <div className="text-center py-8 text-slate-500">
            <Brain className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm mb-3">Add some marks to get AI insights</p>
            <Button size="sm" onClick={generateInsights}>
              Generate Insights
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
