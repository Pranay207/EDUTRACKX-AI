import React, { useState } from "react";
import * as aiService from "@/api/aiService";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Award, TrendingUp, CheckCircle, AlertCircle, 
  Lightbulb, Target, Upload, Sparkles, HelpCircle
} from "lucide-react";
import { 
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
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
    setLoadingExplanation({ ...loadingExplanation, [questionIndex]: true });

    try {
      const explanation = await aiService.explainQuestionMistake(questionData);

      setExplanations({ 
        ...explanations, 
        [questionIndex]: explanation 
      });
    } catch (error) {
      console.error("Error getting explanation:", error);
    }

    setLoadingExplanation({ ...loadingExplanation, [questionIndex]: false });
  };

  const scoreColor = getScoreColor(result.total_score);
  const subject = subjects.find(s => s.id === result.subject_id);

  const questionChartData = result.question_scores?.map((q, idx) => ({
    name: `Q${q.question_number || idx + 1}`,
    score: q.score,
    maxScore: q.max_score,
    percentage: (q.score / q.max_score * 100).toFixed(1)
  })) || [];

  const radarData = result.topic_performance?.map(tp => ({
    topic: tp.topic,
    score: tp.score
  })) || [];

  return (
    <div className="space-y-6">
      {/* Score Card */}
      <Card className={`${scoreColor.bg} ${scoreColor.border} border-2 shadow-xl`}>
        <CardContent className="p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 rounded-2xl bg-white/80 backdrop-blur-sm flex items-center justify-center">
                <Award className={`w-12 h-12 ${scoreColor.text}`} />
              </div>
              <div>
                <h2 className="text-4xl font-bold text-slate-900 mb-1">
                  {result.total_score}%
                </h2>
                <p className="text-lg text-slate-700">Overall Score</p>
                {subject && (
                  <Badge variant="secondary" className="mt-2">
                    {subject.name}
                  </Badge>
                )}
              </div>
            </div>
            {onNewSubmission ? (
              <Button onClick={onNewSubmission} variant="outline">
                <Upload className="w-4 h-4 mr-2" />
                {actionLabel}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Overall Feedback */}
      <Card className="bg-gradient-to-br from-blue-50 to-purple-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-600" />
            AI Feedback
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-800 leading-relaxed">{result.overall_feedback}</p>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
          <CardHeader>
            <CardTitle className="text-lg">Question-by-Question Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={questionChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" style={{ fontSize: '12px' }} />
                <YAxis stroke="#64748B" style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{ background: 'white', border: '1px solid #E2E8F0', borderRadius: '8px' }}
                  formatter={(value, name) => [value, name === "score" ? "Score" : "Max"]}
                />
                <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                  {questionChartData.map((entry, index) => {
                    const color = parseFloat(entry.percentage) >= 75 ? '#10B981' : 
                                 parseFloat(entry.percentage) >= 60 ? '#3B82F6' : '#F59E0B';
                    return <Cell key={`cell-${index}`} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {radarData.length > 0 && (
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Topic Mastery</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#E2E8F0" />
                  <PolarAngleAxis dataKey="topic" stroke="#64748B" style={{ fontSize: '11px' }} />
                  <PolarRadiusAxis stroke="#64748B" />
                  <Radar
                    name="Score"
                    dataKey="score"
                    stroke="#3B82F6"
                    fill="#3B82F6"
                    fillOpacity={0.6}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Question Details */}
      <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5 text-blue-600" />
            Detailed Question Feedback
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {result.question_scores?.map((q, idx) => {
            const qColor = getScoreColor((q.score / q.max_score) * 100);
            const hasExplanation = explanations[idx];
            const isLoadingExplanation = loadingExplanation[idx];

            return (
              <Card key={idx} className={`${qColor.bg} ${qColor.border} border`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <h4 className="font-bold text-slate-900">
                      Question {q.question_number || idx + 1}
                    </h4>
                    <Badge className={qColor.bg}>
                      {q.score}/{q.max_score} points ({((q.score / q.max_score) * 100).toFixed(1)}%)
                    </Badge>
                  </div>

                  {q.question && (
                    <div className="mb-3">
                      <p className="text-sm font-medium text-slate-700 mb-1">Question:</p>
                      <p className="text-sm text-slate-600">{q.question}</p>
                    </div>
                  )}

                  <div className="mb-3">
                    <p className="text-sm font-medium text-slate-700 mb-1">Your Answer:</p>
                    <p className="text-sm text-slate-600 bg-white/50 p-2 rounded">
                      {q.student_answer}
                    </p>
                  </div>

                  <div className="mb-3">
                    <p className="text-sm font-medium text-slate-700 mb-1">ðŸ’¬ Feedback:</p>
                    <p className="text-sm text-slate-700">{q.feedback}</p>
                  </div>

                  {q.strengths && q.strengths.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-semibold text-green-700 mb-1 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" /> Strengths:
                      </p>
                      <ul className="text-xs space-y-1 ml-4">
                        {q.strengths.map((str, i) => (
                          <li key={i} className="text-slate-600">âœ“ {str}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {q.improvements && q.improvements.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-semibold text-orange-700 mb-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Areas to Improve:
                      </p>
                      <ul className="text-xs space-y-1 ml-4">
                        {q.improvements.map((imp, i) => (
                          <li key={i} className="text-slate-600">â†’ {imp}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Explain My Mistake Button */}
                  {q.score < q.max_score && (
                    <div className="mt-4 pt-4 border-t">
                      {!hasExplanation ? (
                        <Button
                          onClick={() => handleExplainMistake(q, idx)}
                          disabled={isLoadingExplanation}
                          variant="outline"
                          size="sm"
                          className="w-full border-purple-300 text-purple-700 hover:bg-purple-50"
                        >
                          {isLoadingExplanation ? (
                            <>
                              <div className="w-4 h-4 mr-2 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                              Generating Explanation...
                            </>
                          ) : (
                            <>
                              <HelpCircle className="w-4 h-4 mr-2" />
                              Explain My Mistake
                            </>
                          )}
                        </Button>
                      ) : (
                        <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-300">
                          <CardHeader>
                            <CardTitle className="text-sm flex items-center gap-2">
                              <Lightbulb className="w-4 h-4 text-purple-600" />
                              Detailed Explanation
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-slate-700 mb-1">
                                What You Missed:
                              </p>
                              <p className="text-xs text-slate-600 bg-white/60 p-2 rounded leading-relaxed">
                                {hasExplanation.detailed_explanation}
                              </p>
                            </div>

                            {hasExplanation.key_concepts_missed && hasExplanation.key_concepts_missed.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-slate-700 mb-1">
                                  Key Concepts:
                                </p>
                                <ul className="text-xs space-y-1 ml-3">
                                  {hasExplanation.key_concepts_missed.map((concept, i) => (
                                    <li key={i} className="text-slate-600">â€¢ {concept}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div>
                              <p className="text-xs font-semibold text-slate-700 mb-1">
                                Why the Reference Answer Works:
                              </p>
                              <p className="text-xs text-slate-600 bg-white/60 p-2 rounded">
                                {hasExplanation.why_reference_is_correct}
                              </p>
                            </div>

                            {hasExplanation.study_tips && hasExplanation.study_tips.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-green-700 mb-1">
                                  ðŸ’¡ Study Tips:
                                </p>
                                <ul className="text-xs space-y-1 ml-3">
                                  {hasExplanation.study_tips.map((tip, i) => (
                                    <li key={i} className="text-slate-600">âœ“ {tip}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {hasExplanation.related_topics && hasExplanation.related_topics.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-blue-700 mb-1">
                                  ðŸ“š Related Topics to Review:
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {hasExplanation.related_topics.map((topic, i) => (
                                    <Badge key={i} variant="outline" className="text-xs bg-blue-50">
                                      {topic}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                            <Button
                              onClick={() => {
                                const newExplanations = { ...explanations };
                                delete newExplanations[idx];
                                setExplanations(newExplanations);
                              }}
                              variant="ghost"
                              size="sm"
                              className="w-full mt-2 text-xs"
                            >
                              Hide Explanation
                            </Button>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </CardContent>
      </Card>

      {/* Improvement Suggestions */}
      <Card className="bg-gradient-to-br from-orange-50 to-yellow-50 border-orange-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-orange-600" />
            Personalized Improvement Plan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {result.improvement_suggestions?.map((suggestion, idx) => (
              <li key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-white/60">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-orange-200 text-orange-700 flex items-center justify-center text-sm font-bold">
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
