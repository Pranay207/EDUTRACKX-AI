import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  TrendingUp, TrendingDown, Target, AlertCircle, 
  CheckCircle, Sparkles, BookOpen, Calendar, 
  Award, Lightbulb, Minus, ArrowRight
} from "lucide-react";

export default function ReportViewer({ report, subjects, terms, filterTerm, filterSubject }) {
  if (!report) return null;

  const getTrendIcon = (trend) => {
    switch (trend) {
      case "improving": return <TrendingUp className="w-5 h-5 text-green-600" />;
      case "declining": return <TrendingDown className="w-5 h-5 text-red-600" />;
      default: return <Minus className="w-5 h-5 text-blue-600" />;
    }
  };

  const getPerformanceColor = (level) => {
    switch (level) {
      case "excellent": return "bg-green-100 text-green-700 border-green-200";
      case "good": return "bg-blue-100 text-blue-700 border-blue-200";
      case "average": return "bg-yellow-100 text-yellow-700 border-yellow-200";
      case "needs_improvement": return "bg-orange-100 text-orange-700 border-orange-200";
      case "critical": return "bg-red-100 text-red-700 border-red-200";
      default: return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-700 border-red-200";
      case "medium": return "bg-yellow-100 text-yellow-700 border-yellow-200";
      case "low": return "bg-green-100 text-green-700 border-green-200";
      default: return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case "study_habits": return <BookOpen className="w-4 h-4" />;
      case "time_management": return <Calendar className="w-4 h-4" />;
      case "course_selection": return <Award className="w-4 h-4" />;
      case "exam_preparation": return <Target className="w-4 h-4" />;
      default: return <Lightbulb className="w-4 h-4" />;
    }
  };

  // Filter subject analysis
  const filteredSubjectAnalysis = report.subject_analysis?.filter(sa => {
    if (filterSubject === "all") return true;
    const subject = subjects.find(s => s.name === sa.subject);
    return subject?.id === filterSubject;
  }) || [];

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-purple-600" />
            Executive Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{report.summary}</p>
        </CardContent>
      </Card>

      {/* Overall Performance */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600" />
            Overall Performance Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Metrics Grid */}
          <div className="grid md:grid-cols-3 gap-4">
            <div className="p-4 rounded-lg bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-600">Current GPA</span>
                <Award className="w-5 h-5 text-purple-600" />
              </div>
              <p className="text-3xl font-bold text-purple-900">{report.overall_performance.current_gpa}</p>
            </div>

            {report.overall_performance.predicted_gpa && (
              <div className="p-4 rounded-lg bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-slate-600">Predicted GPA</span>
                  <Target className="w-5 h-5 text-blue-600" />
                </div>
                <p className="text-3xl font-bold text-blue-900">{report.overall_performance.predicted_gpa}</p>
                {report.overall_performance.confidence && (
                  <Badge variant="secondary" className="mt-2 text-xs">
                    {report.overall_performance.confidence} confidence
                  </Badge>
                )}
              </div>
            )}

            <div className="p-4 rounded-lg bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-600">Performance Trend</span>
                {getTrendIcon(report.overall_performance.trend)}
              </div>
              <p className="text-xl font-bold text-green-900 capitalize">{report.overall_performance.trend}</p>
            </div>
          </div>

          {/* Analysis */}
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-700 leading-relaxed">{report.overall_performance.analysis}</p>
          </div>
        </CardContent>
      </Card>

      {/* Subject-wise Analysis */}
      {filteredSubjectAnalysis.length > 0 && (
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              Subject-wise Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {filteredSubjectAnalysis.map((sa, idx) => {
              const subject = subjects.find(s => s.name === sa.subject);
              
              return (
                <Card key={idx} className="border-slate-200">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {subject && (
                          <div 
                            className="w-3 h-3 rounded-full" 
                            style={{ backgroundColor: subject.color }}
                          />
                        )}
                        <h4 className="font-bold text-slate-900">{sa.subject}</h4>
                      </div>
                      <Badge variant="outline" className={getPerformanceColor(sa.performance_level)}>
                        {sa.performance_level.replace('_', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-slate-700">{sa.analysis}</p>
                    
                    {sa.strengths && sa.strengths.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-green-700 mb-1 flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Strengths:
                        </p>
                        <ul className="text-xs space-y-1 ml-4">
                          {sa.strengths.map((str, i) => (
                            <li key={i} className="text-slate-600">• {str}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {sa.improvements && sa.improvements.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-orange-700 mb-1 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Areas to Improve:
                        </p>
                        <ul className="text-xs space-y-1 ml-4">
                          {sa.improvements.map((imp, i) => (
                            <li key={i} className="text-slate-600">• {imp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Strengths & Areas for Improvement */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Strengths */}
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-green-900">
              <CheckCircle className="w-5 h-5" />
              Key Strengths
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {report.strengths?.map((strength, idx) => (
                <li key={idx} className="flex items-start gap-2 p-3 rounded-lg bg-white border border-green-200">
                  <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-slate-700">{strength}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Areas for Improvement */}
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-orange-900">
              <Target className="w-5 h-5" />
              Areas for Improvement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {report.areas_for_improvement?.map((area, idx) => (
                <li key={idx} className="flex items-start gap-2 p-3 rounded-lg bg-white border border-orange-200">
                  <Target className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-slate-700">{area}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Recommendations */}
      <Card className="border-purple-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-purple-600" />
            Personalized Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {report.recommendations?.map((rec, idx) => (
              <div 
                key={idx}
                className="flex items-start gap-3 p-4 rounded-lg bg-purple-50 border border-purple-200"
              >
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 rounded-full bg-purple-200 flex items-center justify-center">
                    {getCategoryIcon(rec.category)}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-purple-900 capitalize">
                      {rec.category.replace('_', ' ')}
                    </span>
                    <Badge variant="outline" className={getPriorityColor(rec.priority)}>
                      {rec.priority} priority
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-700">{rec.recommendation}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Action Plan */}
      <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-900">
            <Target className="w-5 h-5" />
            Action Plan
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Immediate */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <h4 className="font-bold text-sm text-slate-900">Immediate (This Week)</h4>
            </div>
            <ul className="space-y-2 ml-4">
              {report.action_plan?.immediate?.map((action, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                  <ArrowRight className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Short-term */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-orange-500" />
              <h4 className="font-bold text-sm text-slate-900">Short-term (This Month)</h4>
            </div>
            <ul className="space-y-2 ml-4">
              {report.action_plan?.short_term?.map((action, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                  <ArrowRight className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Long-term */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <h4 className="font-bold text-sm text-slate-900">Long-term (This Semester)</h4>
            </div>
            <ul className="space-y-2 ml-4">
              {report.action_plan?.long_term?.map((action, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                  <ArrowRight className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Motivational Closing */}
      <Card className="border-2 border-purple-300 bg-gradient-to-r from-purple-100 to-blue-100">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <Sparkles className="w-8 h-8 text-purple-600 flex-shrink-0" />
            <div>
              <h3 className="font-bold text-lg text-purple-900 mb-2">Closing Thoughts</h3>
              <p className="text-slate-800 leading-relaxed italic">{report.motivation}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
