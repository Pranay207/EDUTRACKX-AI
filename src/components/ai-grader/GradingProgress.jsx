import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Brain, FileSearch, Sparkles, Award } from "lucide-react";
import { motion } from "framer-motion";

export default function GradingProgress() {
  const steps = [
    { icon: FileSearch, label: "Processing submission", delay: 0 },
    { icon: Brain, label: "Analyzing answers", delay: 0.2 },
    { icon: Sparkles, label: "Generating feedback", delay: 0.4 },
    { icon: Award, label: "Calculating scores", delay: 0.6 }
  ];

  return (
    <Card className="bg-white/80 backdrop-blur-lg border-slate-200 shadow-xl">
      <CardContent className="p-12">
        <div className="text-center space-y-8">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          >
            <Loader2 className="w-16 h-16 mx-auto text-blue-600" />
          </motion.div>

          <div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">
              AI is grading your work...
            </h3>
            <p className="text-slate-600">
              This usually takes 30-60 seconds
            </p>
          </div>

          <div className="max-w-md mx-auto space-y-4">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: step.delay }}
                  className="flex items-center gap-3 p-3 rounded-lg bg-gradient-to-r from-blue-50 to-purple-50"
                >
                  <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
                    <Icon className="w-5 h-5 text-blue-600" />
                  </div>
                  <span className="text-slate-700 font-medium">{step.label}</span>
                </motion.div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
