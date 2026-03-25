import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Cpu, Upload, FileText, Sparkles, TrendingUp, Lightbulb, Target, Award } from "lucide-react";
import SubmissionUpload from "../components/ai-grader/SubmissionUpload";
import GradingProgress from "../components/ai-grader/GradingProgress";
import ResultsDashboard from "../components/ai-grader/ResultsDashboard";
import GradingHistory from "../components/ai-grader/GradingHistory";

export default function AIGrader() {
  const [activeTab, setActiveTab] = useState("upload");
  const [currentResult, setCurrentResult] = useState(null);
  const [isGrading, setIsGrading] = useState(false);

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments'],
    queryFn: () => entities.Assignment.list(),
    initialData: [],
  });

  const { data: gradingHistory = [] } = useQuery({
    queryKey: ['grading-results'],
    queryFn: () => entities.GradingResult.list('-grading_date'),
    initialData: [],
  });

  const handleStartGrading = () => {
    setActiveTab("upload");
    setCurrentResult(null);
  };

  const handleGradingComplete = (result) => {
    setCurrentResult(result);
    setActiveTab("results");
    setIsGrading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center shadow-lg">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                AI Auto-Grader
              </h1>
              <p className="text-gray-600">Instant, intelligent assignment evaluation with personalized feedback</p>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-white/60 backdrop-blur-sm border-blue-200">
            <CardContent className="p-4 text-center">
              <Sparkles className="w-8 h-8 mx-auto mb-2 text-blue-600" />
              <p className="text-sm font-semibold text-slate-900">AI-Powered</p>
              <p className="text-xs text-slate-600">Semantic analysis</p>
            </CardContent>
          </Card>

          <Card className="bg-white/60 backdrop-blur-sm border-purple-200">
            <CardContent className="p-4 text-center">
              <FileText className="w-8 h-8 mx-auto mb-2 text-purple-600" />
              <p className="text-sm font-semibold text-slate-900">OCR Support</p>
              <p className="text-xs text-slate-600">Scanned documents</p>
            </CardContent>
          </Card>

          <Card className="bg-white/60 backdrop-blur-sm border-green-200">
            <CardContent className="p-4 text-center">
              <TrendingUp className="w-8 h-8 mx-auto mb-2 text-green-600" />
              <p className="text-sm font-semibold text-slate-900">Analytics</p>
              <p className="text-xs text-slate-600">Performance insights</p>
            </CardContent>
          </Card>

          <Card className="bg-white/60 backdrop-blur-sm border-orange-200">
            <CardContent className="p-4 text-center">
              <Lightbulb className="w-8 h-8 mx-auto mb-2 text-orange-600" />
              <p className="text-sm font-semibold text-slate-900">Smart Feedback</p>
              <p className="text-xs text-slate-600">Personalized tips</p>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="upload">
              <Upload className="w-4 h-4 mr-2" />
              Submit Assignment
            </TabsTrigger>
            <TabsTrigger value="results" disabled={!currentResult}>
              <Award className="w-4 h-4 mr-2" />
              Results
            </TabsTrigger>
            <TabsTrigger value="history">
              <Target className="w-4 h-4 mr-2" />
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload">
            {isGrading ? (
              <GradingProgress />
            ) : (
              <SubmissionUpload
                subjects={subjects}
                assignments={assignments}
                onGradingStart={() => setIsGrading(true)}
                onGradingComplete={handleGradingComplete}
              />
            )}
          </TabsContent>

          <TabsContent value="results">
            {currentResult ? (
              <ResultsDashboard
                result={currentResult}
                subjects={subjects}
                onNewSubmission={handleStartGrading}
              />
            ) : (
              <Card className="p-12 text-center">
                <Cpu className="w-16 h-16 mx-auto mb-4 text-slate-400" />
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  No Results Yet
                </h3>
                <p className="text-slate-600 mb-4">
                  Submit an assignment to see your AI-graded results
                </p>
                <Button onClick={handleStartGrading}>
                  <Upload className="w-4 h-4 mr-2" />
                  Submit Assignment
                </Button>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="history">
            <GradingHistory
              history={gradingHistory}
              subjects={subjects}
              assignments={assignments}
              onViewResult={setCurrentResult}
              onViewResultTab={() => setActiveTab("results")}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}



