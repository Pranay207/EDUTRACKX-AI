import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, TrendingDown, Lightbulb, X, CheckCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function RiskAlerts({ alerts, subjects, onDismiss, onViewDetails }) {
  if (!alerts || alerts.length === 0) return null;

  const riskAlerts = alerts.filter(a => a.type === "risk_alert" && !a.is_dismissed);

  if (riskAlerts.length === 0) return null;

  const getSeverityColor = (severity) => {
    switch (severity) {
      case "critical": return "bg-red-100 border-red-300 text-red-800";
      case "high": return "bg-orange-100 border-orange-300 text-orange-800";
      case "medium": return "bg-yellow-100 border-yellow-300 text-yellow-800";
      default: return "bg-blue-100 border-blue-300 text-blue-800";
    }
  };

  const getSeverityIcon = (severity) => {
    if (severity === "critical" || severity === "high") {
      return <AlertTriangle className="w-5 h-5 text-red-600" />;
    }
    return <TrendingDown className="w-5 h-5 text-orange-600" />;
  };

  const getSubjectName = (subjectId) => {
    const subject = subjects?.find(s => s.id === subjectId);
    return subject?.name || "Unknown Subject";
  };

  return (
    <Card className="border-2 border-red-200 bg-gradient-to-br from-red-50 to-orange-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-red-800">
          <AlertTriangle className="w-5 h-5" />
          Performance Risk Alerts
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <AnimatePresence>
          {riskAlerts.map((alert) => (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -100 }}
              className={`p-4 rounded-lg border-2 ${getSeverityColor(alert.severity)}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1">
                  {getSeverityIcon(alert.severity)}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-bold">{alert.title}</h4>
                      <Badge variant="outline" className="text-xs">
                        {alert.severity}
                      </Badge>
                    </div>
                    {alert.subject_id && (
                      <p className="text-sm font-semibold mb-1">
                        Subject: {getSubjectName(alert.subject_id)}
                      </p>
                    )}
                    <p className="text-sm mb-2">{alert.message}</p>
                    
                    {alert.current_performance && (
                      <div className="text-sm mb-2">
                        <span className="font-semibold">Current Average:</span> {alert.current_performance.toFixed(1)}%
                        {alert.predicted_grade && (
                          <span className="ml-3">
                            <span className="font-semibold">Predicted Grade:</span> {alert.predicted_grade}
                          </span>
                        )}
                      </div>
                    )}

                    {(alert.danger_score || alert.fail_likelihood || alert.days_until_exam !== null) && (
                      <div className="mb-2 flex flex-wrap gap-3 text-xs font-medium">
                        {alert.danger_score ? <span>Danger score: {alert.danger_score}/100</span> : null}
                        {alert.fail_likelihood ? <span>Failure likelihood: {alert.fail_likelihood}%</span> : null}
                        {alert.days_until_exam !== null && alert.days_until_exam !== undefined ? (
                          <span>
                            Exam window: {alert.days_until_exam} day{alert.days_until_exam === 1 ? "" : "s"}
                            {alert.exam_title ? ` to ${alert.exam_title}` : ""}
                          </span>
                        ) : null}
                      </div>
                    )}

                    {alert.suggestions && alert.suggestions.length > 0 && (
                      <div className="mt-2 space-y-1">
                        <p className="text-xs font-semibold flex items-center gap-1">
                          <Lightbulb className="w-3 h-3" /> Recommended Actions:
                        </p>
                        <ul className="text-xs space-y-1 ml-4">
                          {alert.suggestions.map((suggestion, idx) => (
                            <li key={idx} className="flex items-start gap-1">
                              <span>•</span>
                              <span>{suggestion}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onViewDetails(alert)}
                        className="text-xs"
                      >
                        Get Detailed Help
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDismiss(alert.id)}
                        className="text-xs"
                      >
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Mark Reviewed
                      </Button>
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => onDismiss(alert.id)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
