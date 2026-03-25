import React, { useState } from "react";
import * as aiService from "@/api/aiService";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Brain, X, Loader2, TrendingUp, AlertTriangle, Target, Sparkles } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export default function AIGradePredictor({ subjects, marks, enrollments, terms, onClose }) {
  const [selectedSubject, setSelectedSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState(null);

  const handlePredict = async () => {
    if (!selectedSubject) return;

    setLoading(true);
    setError(null);
    setPrediction(null);

    try {
      const subject = subjects.find(s => s.id === selectedSubject);
      const subjectMarks = marks.filter(m => m.subject_id === selectedSubject);
      
      if (subjectMarks.length === 0) {
        setError("No marks available for this subject to make predictions");
        setLoading(false);
        return;
      }

      // Calculate current stats
      const weightedScore = subjectMarks.reduce((sum, mark) => {
        const percentage = (mark.marks_obtained / mark.max_marks) * 100;
        const weight = mark.weightage || 10;
        return sum + (percentage * weight);
      }, 0);

      const totalWeight = subjectMarks.reduce((sum, mark) => sum + (mark.weightage || 10), 0);
      const currentAverage = weightedScore / totalWeight;
      const remainingWeightage = 100 - totalWeight;

      // Prepare data for AI
      const marksData = subjectMarks.map(m => ({
        title: m.title,
        type: m.exam_type,
        score: `${m.marks_obtained}/${m.max_marks}`,
        percentage: ((m.marks_obtained / m.max_marks) * 100).toFixed(1),
        weightage: m.weightage || 0,
        date: m.date
      }));

      const result = await aiService.generateGradePrediction({
        subject: {
          name: subject.name,
          code: subject.code,
          credits: subject.credits,
        },
        currentAverage: Number(currentAverage.toFixed(1)),
        completedWeightage: totalWeight,
        remainingWeightage,
        marks: marksData,
      });

      setPrediction({
        ...result,
        currentAverage,
        totalWeight,
        remainingWeightage,
        subject
      });
    } catch (err) {
      console.error("Prediction error:", err);
      setError("Failed to generate prediction. Please try again.");
    }

    setLoading(false);
  };

  const getTrendIcon = (trend) => {
    switch (trend) {
      case "improving": return <TrendingUp className="w-5 h-5 text-green-600" />;
      case "declining": return <AlertTriangle className="w-5 h-5 text-red-600" />;
      default: return <Target className="w-5 h-5 text-blue-600" />;
    }
  };

  const getRiskColor = (risk) => {
    switch (risk) {
      case "low": return "bg-green-100 text-green-700 border-green-200";
      case "medium": return "bg-yellow-100 text-yellow-700 border-yellow-200";
      case "high": return "bg-orange-100 text-orange-700 border-orange-200";
      case "critical": return "bg-red-100 text-red-700 border-red-200";
      default: return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getGradeColor = (grade) => {
    if (grade?.startsWith('A')) return "bg-green-100 text-green-700 border-green-200";
    if (grade?.startsWith('B')) return "bg-blue-100 text-blue-700 border-blue-200";
    if (grade?.startsWith('C')) return "bg-yellow-100 text-yellow-700 border-yellow-200";
    if (grade?.startsWith('D')) return "bg-orange-100 text-orange-700 border-orange-200";
    return "bg-red-100 text-red-700 border-red-200";
  };

  // Filter subjects that have marks
  const subjectsWithMarks = subjects.filter(subject => 
    marks.some(m => m.subject_id === subject.id)
  );

  return (
    <Card className="fixed inset-4 md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-4xl z-50 bg-white shadow-2xl overflow-auto max-h-[90vh]">
      <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-blue-50">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-6 h-6 text-purple-600" />
            AI Grade Predictor
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-6 space-y-6">
        {/* Subject Selection */}
        <div className="space-y-2">
          <Label>Select Subject</Label>
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a subject to predict..." />
            </SelectTrigger>
            <SelectContent>
              {subjectsWithMarks.map(subject => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name} ({subject.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-900">
            <p className="text-sm">{error}</p>
          </div>
        )}

        {loading && (
          <div className="text-center py-12">
            <Loader2 className="w-12 h-12 mx-auto mb-4 text-purple-600 animate-spin" />
            <p className="text-slate-600">Analyzing performance and generating predictions...</p>
          </div>
        )}

        {prediction && !loading && (
          <div className="space-y-6">
            {/* Summary */}
            <div className="p-6 rounded-xl bg-gradient-to-r from-purple-100 to-blue-100 border border-purple-200">
              <div className="flex items-start gap-3 mb-3">
                <Sparkles className="w-6 h-6 text-purple-700 flex-shrink-0 mt-1" />
                <p className="text-purple-900">{prediction.summary}</p>
              </div>
            </div>

            {/* Current vs Predicted */}
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-slate-600">Current Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <div className="text-4xl font-bold text-slate-900 mb-2">
                      {prediction.currentAverage.toFixed(1)}%
                    </div>
                    <Progress value={prediction.currentAverage} className="h-2 mb-2" />
                    <p className="text-sm text-slate-600">
                      Based on {prediction.totalWeight}% weightage
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-blue-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm text-purple-600">Predicted Final Grade</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-3 mb-2">
                      <div className="text-4xl font-bold text-purple-900">
                        {prediction.predicted_percentage.toFixed(1)}%
                      </div>
                      <Badge variant="outline" className={getGradeColor(prediction.predicted_grade)}>
                        {prediction.predicted_grade}
                      </Badge>
                    </div>
                    <Progress value={prediction.predicted_percentage} className="h-2 mb-2" />
                    <p className="text-sm text-purple-700 font-semibold">
                      Grade Point: {prediction.predicted_gpa.toFixed(1)}/10
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Metrics */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-white border border-slate-200 text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                  {getTrendIcon(prediction.trend)}
                  <span className="font-semibold text-slate-900 capitalize">{prediction.trend}</span>
                </div>
                <p className="text-xs text-slate-600">Performance Trend</p>
              </div>

              <div className="p-4 rounded-lg bg-white border border-slate-200 text-center">
                <Badge variant="outline" className={getRiskColor(prediction.risk_level)}>
                  {prediction.risk_level.toUpperCase()} RISK
                </Badge>
                <p className="text-xs text-slate-600 mt-2">Risk Level</p>
              </div>

              <div className="p-4 rounded-lg bg-white border border-slate-200 text-center">
                <div className="font-semibold text-slate-900 mb-2 capitalize">
                  {prediction.confidence} Confidence
                </div>
                <p className="text-xs text-slate-600">Prediction Accuracy</p>
              </div>
            </div>

            {/* Grade Targets */}
            <Card className="border-blue-200 bg-blue-50">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Target className="w-5 h-5 text-blue-600" />
                  What You Need for Different Grades
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="p-3 rounded-lg bg-white">
                  <span className="font-semibold text-green-700">For an A:</span>
                  <span className="ml-2 text-slate-700">{prediction.grade_targets.for_a}</span>
                </div>
                <div className="p-3 rounded-lg bg-white">
                  <span className="font-semibold text-blue-700">For a B:</span>
                  <span className="ml-2 text-slate-700">{prediction.grade_targets.for_b}</span>
                </div>
                <div className="p-3 rounded-lg bg-white">
                  <span className="font-semibold text-yellow-700">For a C:</span>
                  <span className="ml-2 text-slate-700">{prediction.grade_targets.for_c}</span>
                </div>
              </CardContent>
            </Card>

            {/* Recommendations */}
            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-purple-600" />
                  Recommendations to Improve
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {prediction.recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-purple-50">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-200 text-purple-700 flex items-center justify-center text-sm font-bold">
                        {idx + 1}
                      </span>
                      <span className="text-slate-700">{rec}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        )}
      </CardContent>

      <CardFooter className="border-t flex justify-between">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        {!prediction && (
          <Button
            onClick={handlePredict}
            disabled={!selectedSubject || loading}
            className="bg-gradient-to-r from-purple-600 to-blue-600"
          >
            <Brain className="w-4 h-4 mr-2" />
            {loading ? "Predicting..." : "Predict Grade"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
