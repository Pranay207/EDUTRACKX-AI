import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, X, TrendingUp, Award, Target } from "lucide-react";
import { motion } from "framer-motion";

export default function MotivationalCard({ message, onDismiss }) {
  if (!message) return null;

  const getIcon = (type) => {
    switch (type) {
      case "celebration": return <Award className="w-6 h-6 text-yellow-600" />;
      case "motivation": return <Sparkles className="w-6 h-6 text-purple-600" />;
      case "study_tip": return <Target className="w-6 h-6 text-blue-600" />;
      default: return <TrendingUp className="w-6 h-6 text-green-600" />;
    }
  };

  const getGradient = (type) => {
    switch (type) {
      case "celebration": return "from-yellow-50 to-amber-50";
      case "motivation": return "from-purple-50 to-pink-50";
      case "study_tip": return "from-blue-50 to-cyan-50";
      default: return "from-green-50 to-emerald-50";
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
    >
      <Card className={`bg-gradient-to-br ${getGradient(message.type)} border-2 border-opacity-50`}>
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-white rounded-full shadow-md">
              {getIcon(message.type)}
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-lg mb-2">{message.title}</h3>
              <p className="text-gray-700 mb-3">{message.message}</p>
              {message.suggestions && message.suggestions.length > 0 && (
                <ul className="space-y-1 text-sm">
                  {message.suggestions.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-purple-600">✓</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDismiss(message.id)}
              className="h-8 w-8"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
