import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, AlertCircle } from "lucide-react";

export default function SubjectPerformanceCard({ subject, marks = [] }) {
  const getSubjectStats = () => {
    if (marks.length === 0) return { average: 0, count: 0, highest: 0 };
    
    const percentages = marks.map(m => (m.marks_obtained / m.max_marks) * 100);
    const average = percentages.reduce((a, b) => a + b, 0) / percentages.length;
    const highest = Math.max(...percentages);
    
    return {
      average: average.toFixed(1),
      count: marks.length,
      highest: highest.toFixed(1)
    };
  };

  const getGradeColor = (percentage) => {
    if (percentage >= 90) return "text-green-600";
    if (percentage >= 80) return "text-blue-600";
    if (percentage >= 70) return "text-yellow-600";
    if (percentage >= 60) return "text-orange-600";
    return "text-red-600";
  };

  const getPerformanceStatus = (percentage) => {
    if (percentage >= 85) return { icon: TrendingUp, label: "Excellent", color: "bg-green-100 text-green-700" };
    if (percentage >= 70) return { icon: TrendingUp, label: "Good", color: "bg-blue-100 text-blue-700" };
    if (percentage >= 60) return { icon: AlertCircle, label: "Average", color: "bg-yellow-100 text-yellow-700" };
    return { icon: TrendingDown, label: "Needs Focus", color: "bg-red-100 text-red-700" };
  };

  const stats = getSubjectStats();
  const status = getPerformanceStatus(parseFloat(stats.average));
  const StatusIcon = status.icon;

  return (
    <Card className="bg-white/80 backdrop-blur-sm border-slate-200 hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2 mb-2">
          <div 
            className="w-3 h-3 rounded-full" 
            style={{ backgroundColor: subject.color }}
          />
          <CardTitle className="text-lg">{subject.name}</CardTitle>
        </div>
        <p className="text-xs text-slate-600">{subject.code}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-600">Average Score</p>
            <p className={`text-3xl font-bold ${getGradeColor(parseFloat(stats.average))}`}>
              {stats.average}%
            </p>
          </div>
          <Badge variant="secondary" className={`${status.color} border-0`}>
            <StatusIcon className="w-3 h-3 mr-1" />
            {status.label}
          </Badge>
        </div>
        
        <Progress value={parseFloat(stats.average)} className="h-2" />
        
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="text-center p-2 bg-blue-50 rounded-lg">
            <p className="text-xs text-slate-600">Assessments</p>
            <p className="text-lg font-bold text-blue-700">{stats.count}</p>
          </div>
          <div className="text-center p-2 bg-purple-50 rounded-lg">
            <p className="text-xs text-slate-600">Highest</p>
            <p className="text-lg font-bold text-purple-700">{stats.highest}%</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
