import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Calendar, Award, TrendingUp, FileText } from "lucide-react";
import { format } from "date-fns";

export default function GradingHistory({ history, subjects, assignments, onViewResult, onViewResultTab }) {
  const getScoreColor = (score) => {
    if (score >= 90) return "bg-green-100 text-green-700 border-green-200";
    if (score >= 75) return "bg-blue-100 text-blue-700 border-blue-200";
    if (score >= 60) return "bg-yellow-100 text-yellow-700 border-yellow-200";
    return "bg-red-100 text-red-700 border-red-200";
  };

  const handleViewResult = (result) => {
    onViewResult(result);
    onViewResultTab();
  };

  if (history.length === 0) {
    return (
      <Card className="p-12 text-center bg-white/80 backdrop-blur-sm">
        <FileText className="w-16 h-16 mx-auto mb-4 text-slate-400" />
        <h3 className="text-xl font-semibold text-slate-900 mb-2">
          No Grading History Yet
        </h3>
        <p className="text-slate-600">
          Your previous AI grading results will appear here
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {history.map((result) => {
        const subject = subjects.find(s => s.id === result.subject_id);
        const assignment = assignments.find(a => a.id === result.assignment_id);

        return (
          <Card key={result.id} className="bg-white/80 backdrop-blur-sm border-slate-200 hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge variant="outline" className={getScoreColor(result.total_score)}>
                      {result.total_score}%
                    </Badge>
                    <Badge variant="secondary">
                      {subject?.name || "Unknown Subject"}
                    </Badge>
                    {assignment && (
                      <Badge variant="outline">
                        {assignment.title}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-sm text-slate-600 mb-3">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {format(new Date(result.grading_date), "MMM d, yyyy 'at' h:mm a")}
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="w-4 h-4" />
                      {result.submission_type === "ocr" ? "Uploaded File (OCR)" : 
                       result.submission_type === "file" ? "Uploaded File" : 
                       "Text Input"}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 line-clamp-2">
                    {result.overall_feedback}
                  </p>

                  {result.improvement_suggestions && result.improvement_suggestions.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-slate-700 mb-1">
                        Key Improvement:
                      </p>
                      <p className="text-xs text-slate-600">
                        → {result.improvement_suggestions[0]}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2 ml-4">
                  <Button
                    onClick={() => handleViewResult(result)}
                    variant="outline"
                    size="sm"
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    View Details
                  </Button>

                  {result.question_scores && (
                    <div className="text-xs text-slate-600">
                      {result.question_scores.length} question{result.question_scores.length !== 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
