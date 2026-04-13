import React, { useState } from "react";
import * as aiService from "@/api/aiService";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  Award,
  CheckCircle,
  HelpCircle,
  Lightbulb,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ResultsDashboard({ result, subjects, onNewSubmission, actionLabel = "New Submission" }) {
  const [loadingExplanation, setLoadingExplanation] = useState({});
  const [explanations, setExplanations] = useState({});

  const getScoreColor = (score) => {
    if (score >= 90) return { bg: "bg-green-100", text: "text-green-700", border: "border-green-300" };
    if (score >= 75) return { bg: "bg-blue-100", text: "text-blue-700", border: "border-blue-300" };
    if (score >= 60) return { bg: "bg-yellow-100", text: "text-yellow-700", border: "border-yellow-300" };
    return { bg: "bg-red-100", text: "text-red-700", border: "border-red-300" };
  };

  const handleExplainMistake = async (questionData, questionIndex) => {
    setLoadingExplanation((prev) => ({ ...prev, [questionIndex]: true }));

    try {
      const explanation = await aiService.explainQuestionMistake(questionData);
      setExplanations((prev) => ({ ...prev, [questionIndex]: explanation }));
    } catch (error) {
      console.error("Error getting explanation:", error);
    } finally {
      setLoadingExplanation((prev) => ({ ...prev, [questionIndex]: false }));
    }
  };

  const scoreColor = getScoreColor(result.total_score);
  const subject = subjects.find((item) => item.id === result.subject_id);

  const questionChartData =
    result.question_scores?.map((question, idx) => ({
      name: `Q${question.question_number || idx + 1}`,
      score: question.score,
      maxScore: question.max_score,
      percentage: ((question.score / question.max_score) * 100).toFixed(1),
    })) || [];

  const radarData =
    result.topic_performance?.map((topicPerformance) => ({
      topic: topicPerformance.topic,
      score: topicPerformance.score,
    })) || [];

  return (
    <div className="space-y-6">
      <Card className={`${scoreColor.bg} ${scoreColor.border} border-2 shadow-xl`}>
        <CardContent className="p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-white/80 backdrop-blur-sm">
                <Award className={`h-12 w-12 ${scoreColor.text}`} />
              </div>
              <div>
                <h2 className="mb-1 text-4xl font-bold text-slate-900">{result.total_score}%</h2>
                <p className="text-lg text-slate-700">Overall Score</p>
                {subject ? (
                  <Badge variant="secondary" className="mt-2">
                    {subject.name}
                  </Badge>
                ) : null}
              </div>
            </div>
            {onNewSubmission ? (
              <Button onClick={onNewSubmission} variant="outline">
                <Upload className="mr-2 h-4 w-4" />
                {actionLabel}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-purple-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-600" />
            AI Feedback
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="leading-relaxed text-slate-800">{result.overall_feedback}</p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-lg">Question-by-Question Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={questionChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" style={{ fontSize: "12px" }} />
                <YAxis stroke="#64748B" style={{ fontSize: "12px" }} />
                <Tooltip
                  contentStyle={{ background: "white", border: "1px solid #E2E8F0", borderRadius: "8px" }}
                  formatter={(value, name) => [value, name === "score" ? "Score" : "Max"]}
                />
                <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                  {questionChartData.map((entry, index) => {
                    const color =
                      parseFloat(entry.percentage) >= 75
                        ? "#10B981"
                        : parseFloat(entry.percentage) >= 60
                          ? "#3B82F6"
                          : "#F59E0B";
                    return <Cell key={`cell-${index}`} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {radarData.length > 0 ? (
          <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">Topic Mastery</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#E2E8F0" />
                  <PolarAngleAxis dataKey="topic" stroke="#64748B" style={{ fontSize: "11px" }} />
                  <PolarRadiusAxis stroke="#64748B" />
                  <Radar name="Score" dataKey="score" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.6} />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-blue-600" />
            Detailed Question Feedback
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {result.question_scores?.map((question, idx) => {
            const qColor = getScoreColor((question.score / question.max_score) * 100);
            const hasExplanation = explanations[idx];
            const isLoadingExplanation = loadingExplanation[idx];

            return (
              <Card key={idx} className={`${qColor.bg} ${qColor.border} border`}>
                <CardContent className="p-4">
                  <div className="mb-3 flex items-start justify-between">
                    <h4 className="font-bold text-slate-900">Question {question.question_number || idx + 1}</h4>
                    <Badge className={qColor.bg}>
                      {question.score}/{question.max_score} points (
                      {((question.score / question.max_score) * 100).toFixed(1)}%)
                    </Badge>
                  </div>

                  {question.question ? (
                    <div className="mb-3">
                      <p className="mb-1 text-sm font-medium text-slate-700">Question:</p>
                      <p className="text-sm text-slate-600">{question.question}</p>
                    </div>
                  ) : null}

                  <div className="mb-3">
                    <p className="mb-1 text-sm font-medium text-slate-700">Your Answer:</p>
                    <p className="rounded bg-white/50 p-2 text-sm text-slate-600">{question.student_answer}</p>
                  </div>

                  <div className="mb-3">
                    <p className="mb-1 text-sm font-medium text-slate-700">Feedback:</p>
                    <p className="text-sm text-slate-700">{question.feedback}</p>
                  </div>

                  {question.strengths?.length ? (
                    <div className="mb-2">
                      <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-green-700">
                        <CheckCircle className="h-3 w-3" />
                        Strengths:
                      </p>
                      <ul className="ml-4 list-disc space-y-1 text-xs">
                        {question.strengths.map((strength, index) => (
                          <li key={index} className="text-slate-600">
                            {strength}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {question.improvements?.length ? (
                    <div className="mb-3">
                      <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-orange-700">
                        <AlertCircle className="h-3 w-3" />
                        Areas to Improve:
                      </p>
                      <ul className="ml-4 list-disc space-y-1 text-xs">
                        {question.improvements.map((improvement, index) => (
                          <li key={index} className="text-slate-600">
                            {improvement}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {question.score < question.max_score ? (
                    <div className="mt-4 border-t pt-4">
                      {!hasExplanation ? (
                        <Button
                          onClick={() => handleExplainMistake(question, idx)}
                          disabled={isLoadingExplanation}
                          variant="outline"
                          size="sm"
                          className="w-full border-purple-300 text-purple-700 hover:bg-purple-50"
                        >
                          {isLoadingExplanation ? (
                            <>
                              <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-purple-600 border-t-transparent" />
                              Generating Explanation...
                            </>
                          ) : (
                            <>
                              <HelpCircle className="mr-2 h-4 w-4" />
                              Explain My Mistake
                            </>
                          )}
                        </Button>
                      ) : (
                        <Card className="border-purple-300 bg-gradient-to-br from-purple-50 to-blue-50">
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm">
                              <Lightbulb className="h-4 w-4 text-purple-600" />
                              Detailed Explanation
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div>
                              <p className="mb-1 text-xs font-semibold text-slate-700">What You Missed:</p>
                              <p className="rounded bg-white/60 p-2 text-xs leading-relaxed text-slate-600">
                                {hasExplanation.detailed_explanation}
                              </p>
                            </div>

                            {hasExplanation.key_concepts_missed?.length ? (
                              <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Key Concepts:</p>
                                <ul className="ml-3 list-disc space-y-1 text-xs">
                                  {hasExplanation.key_concepts_missed.map((concept, index) => (
                                    <li key={index} className="text-slate-600">
                                      {concept}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : null}

                            <div>
                              <p className="mb-1 text-xs font-semibold text-slate-700">Why the Reference Answer Works:</p>
                              <p className="rounded bg-white/60 p-2 text-xs text-slate-600">
                                {hasExplanation.why_reference_is_correct}
                              </p>
                            </div>

                            {hasExplanation.study_tips?.length ? (
                              <div>
                                <p className="mb-1 text-xs font-semibold text-green-700">Study Tips:</p>
                                <ul className="ml-3 list-disc space-y-1 text-xs">
                                  {hasExplanation.study_tips.map((tip, index) => (
                                    <li key={index} className="text-slate-600">
                                      {tip}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : null}

                            {hasExplanation.related_topics?.length ? (
                              <div>
                                <p className="mb-1 text-xs font-semibold text-blue-700">Related Topics to Review:</p>
                                <div className="flex flex-wrap gap-1">
                                  {hasExplanation.related_topics.map((topic, index) => (
                                    <Badge key={index} variant="outline" className="bg-blue-50 text-xs">
                                      {topic}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            ) : null}

                            <Button
                              onClick={() => {
                                setExplanations((prev) => {
                                  const next = { ...prev };
                                  delete next[idx];
                                  return next;
                                });
                              }}
                              variant="ghost"
                              size="sm"
                              className="mt-2 w-full text-xs"
                            >
                              Hide Explanation
                            </Button>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </CardContent>
      </Card>

      <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-yellow-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-orange-600" />
            Personalized Improvement Plan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {result.improvement_suggestions?.map((suggestion, idx) => (
              <li key={idx} className="flex items-start gap-3 rounded-lg bg-white/60 p-3">
                <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-orange-200 text-sm font-bold text-orange-700">
                  {idx + 1}
                </span>
                <span className="text-slate-700">{suggestion}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
