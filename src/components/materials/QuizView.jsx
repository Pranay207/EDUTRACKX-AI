import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, RotateCcw, TrendingUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function QuizView({ material, subject }) {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [quizCompleted, setQuizCompleted] = useState(false);

  const questions = material.content.questions || [];
  const question = questions[currentQuestion];

  const handleSelectAnswer = (optionIndex) => {
    if (quizCompleted) return;
    
    setSelectedAnswers({
      ...selectedAnswers,
      [currentQuestion]: optionIndex
    });
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setShowResults(false);
    } else {
      setQuizCompleted(true);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1);
      setShowResults(false);
    }
  };

  const handleSubmit = () => {
    setShowResults(true);
  };

  const handleReset = () => {
    setCurrentQuestion(0);
    setSelectedAnswers({});
    setShowResults(false);
    setQuizCompleted(false);
  };

  const calculateScore = () => {
    let correct = 0;
    questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correct_answer) {
        correct++;
      }
    });
    return {
      correct,
      total: questions.length,
      percentage: (correct / questions.length * 100).toFixed(1)
    };
  };

  const score = calculateScore();
  const isCorrect = selectedAnswers[currentQuestion] === question?.correct_answer;

  if (quizCompleted) {
    return (
      <div className="space-y-6">
        {/* Results Card */}
        <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Quiz Complete! 🎉</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-6">
            <div className="w-48 h-48 mx-auto relative">
              <svg className="transform -rotate-90 w-48 h-48">
                <circle
                  cx="96"
                  cy="96"
                  r="88"
                  stroke="currentColor"
                  strokeWidth="12"
                  fill="transparent"
                  className="text-gray-200"
                />
                <circle
                  cx="96"
                  cy="96"
                  r="88"
                  stroke="currentColor"
                  strokeWidth="12"
                  fill="transparent"
                  strokeDasharray={`${2 * Math.PI * 88}`}
                  strokeDashoffset={`${2 * Math.PI * 88 * (1 - score.percentage / 100)}`}
                  className="text-purple-600"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-5xl font-bold text-purple-700">{score.percentage}%</div>
                <div className="text-sm text-gray-600">{score.correct}/{score.total} correct</div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-semibold">
                {score.percentage >= 90 ? "Excellent! 🌟" : 
                 score.percentage >= 70 ? "Great Job! 👍" : 
                 score.percentage >= 50 ? "Good Effort! 💪" : 
                 "Keep Practicing! 📚"}
              </h3>
              <p className="text-gray-600">
                You answered {score.correct} out of {score.total} questions correctly
              </p>
            </div>

            <Button
              onClick={handleReset}
              size="lg"
              className="bg-gradient-to-r from-purple-600 to-blue-600"
            >
              <RotateCcw className="w-5 h-5 mr-2" />
              Retake Quiz
            </Button>
          </CardContent>
        </Card>

        {/* Question Review */}
        <Card>
          <CardHeader>
            <CardTitle>Question Review</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {questions.map((q, idx) => {
              const userAnswer = selectedAnswers[idx];
              const isCorrect = userAnswer === q.correct_answer;
              
              return (
                <div key={idx} className={`p-4 rounded-lg border-2 ${isCorrect ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-semibold text-gray-900">Q{idx + 1}. {q.question}</p>
                    {isCorrect ? (
                      <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                    )}
                  </div>
                  <div className="text-sm space-y-1">
                    <p className={isCorrect ? "text-green-700" : "text-red-700"}>
                      Your answer: {q.options[userAnswer]}
                    </p>
                    {!isCorrect && (
                      <p className="text-green-700">
                        Correct answer: {q.options[q.correct_answer]}
                      </p>
                    )}
                    <p className="text-gray-600 mt-2 italic">{q.explanation}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: subject?.color }}
                />
                <Badge variant="outline">{subject?.name}</Badge>
                <Badge className="bg-green-100 text-green-700">Quiz</Badge>
              </div>
              <CardTitle className="text-2xl">{material.title}</CardTitle>
            </div>
            <Badge variant="secondary" className="text-lg px-4 py-2">
              {currentQuestion + 1} / {questions.length}
            </Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div 
          className="bg-purple-600 h-2 rounded-full transition-all duration-300"
          style={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
        >
          <Card className="bg-white shadow-lg">
            <CardHeader>
              <div className="flex items-start justify-between">
                <CardTitle className="text-xl">
                  {question?.question}
                </CardTitle>
                {question?.difficulty && (
                  <Badge variant="outline">{question.difficulty}</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {question?.options.map((option, idx) => {
                const isSelected = selectedAnswers[currentQuestion] === idx;
                const isCorrectOption = idx === question.correct_answer;
                const showCorrect = showResults && isCorrectOption;
                const showWrong = showResults && isSelected && !isCorrectOption;
                
                return (
                  <button
                    key={idx}
                    onClick={() => handleSelectAnswer(idx)}
                    disabled={showResults}
                    className={`w-full p-4 rounded-lg border-2 text-left transition-all ${
                      showCorrect ? 'border-green-500 bg-green-50' :
                      showWrong ? 'border-red-500 bg-red-50' :
                      isSelected ? 'border-purple-500 bg-purple-50' :
                      'border-gray-200 hover:border-purple-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`${showCorrect || showWrong ? 'font-semibold' : ''}`}>
                        {String.fromCharCode(65 + idx)}. {option}
                      </span>
                      {showCorrect && <CheckCircle className="w-5 h-5 text-green-600" />}
                      {showWrong && <XCircle className="w-5 h-5 text-red-600" />}
                    </div>
                  </button>
                );
              })}
            </CardContent>

            {showResults && question?.explanation && (
              <CardContent>
                <div className={`p-4 rounded-lg ${isCorrect ? 'bg-green-50 border border-green-200' : 'bg-blue-50 border border-blue-200'}`}>
                  <p className={`font-semibold mb-2 ${isCorrect ? 'text-green-900' : 'text-blue-900'}`}>
                    {isCorrect ? '✓ Correct!' : 'Explanation:'}
                  </p>
                  <p className={`text-sm ${isCorrect ? 'text-green-800' : 'text-blue-800'}`}>
                    {question.explanation}
                  </p>
                </div>
              </CardContent>
            )}

            <CardFooter className="flex justify-between border-t">
              <Button
                variant="outline"
                onClick={handlePrevious}
                disabled={currentQuestion === 0}
              >
                Previous
              </Button>

              <div className="flex gap-2">
                {!showResults && selectedAnswers[currentQuestion] !== undefined && (
                  <Button onClick={handleSubmit} variant="outline">
                    Check Answer
                  </Button>
                )}
                
                {showResults && (
                  <Button
                    onClick={handleNext}
                    className="bg-gradient-to-r from-purple-600 to-blue-600"
                  >
                    {currentQuestion === questions.length - 1 ? 'Finish Quiz' : 'Next Question'}
                  </Button>
                )}
              </div>
            </CardFooter>
          </Card>
        </motion.div>
      </AnimatePresence>

      {/* Current Score */}
      <Card className="bg-gradient-to-r from-blue-50 to-cyan-50">
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              <span className="font-semibold text-gray-900">Current Progress</span>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-blue-700">
                {score.correct}/{Object.keys(selectedAnswers).length}
              </p>
              <p className="text-sm text-gray-600">answered correctly</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
