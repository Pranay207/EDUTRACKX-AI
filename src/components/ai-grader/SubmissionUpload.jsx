import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import * as aiService from "@/api/aiService";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Upload, FileText, Type, AlertCircle, Cpu, CheckCircle, Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function SubmissionUpload({ subjects, assignments, onGradingStart, onGradingComplete }) {
  const generalEvaluationValue = "general-evaluation";
  const [submissionMethod, setSubmissionMethod] = useState("text");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedAssignment, setSelectedAssignment] = useState("");
  const [textInput, setTextInput] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [grammarCheckEnabled, setGrammarCheckEnabled] = useState(false);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);
  const [grammarSuggestions, setGrammarSuggestions] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
      if (!validTypes.includes(selectedFile.type)) {
        setError("Please upload a JPEG, PNG, or PDF file");
        setFile(null);
        return;
      }
      
      if (selectedFile.size > 10 * 1024 * 1024) {
        setError("File size must be less than 10MB");
        setFile(null);
        return;
      }
      
      setFile(selectedFile);
      setError(null);
    }
  };

  const handleGrammarCheck = async () => {
    if (!textInput.trim()) {
      setError("Please enter text to check grammar");
      return;
    }

    setIsCheckingGrammar(true);
    setError(null);

    try {
      const result = await aiService.reviewSubmissionGrammar(textInput);

      setGrammarSuggestions(result);
    } catch (err) {
      console.error("Grammar check error:", err);
      setError("Failed to check grammar. Please try again.");
    }

    setIsCheckingGrammar(false);
  };

  const applyGrammarCorrections = () => {
    if (grammarSuggestions?.corrected_text) {
      setTextInput(grammarSuggestions.corrected_text);
      setGrammarSuggestions(null);
    }
  };

  const handleSubmit = async () => {
    setError(null);

    if (!selectedSubject) {
      setError("Please select a subject");
      return;
    }

    if (submissionMethod === "text" && !textInput.trim()) {
      setError("Please enter your answers");
      return;
    }

    if (submissionMethod === "file" && !file) {
      setError("Please upload a file");
      return;
    }

    // Check grammar if enabled and using text input
    if (grammarCheckEnabled && submissionMethod === "text" && !grammarSuggestions) {
      await handleGrammarCheck();
      setError("Grammar check completed. Review suggestions below or proceed with grading.");
      return;
    }

    onGradingStart();

    try {
      let submittedText = "";
      let fileUrl = null;
      let submissionType = submissionMethod;

      if (submissionMethod === "file") {
        try {
          const extractResult = await aiService.extractTextFromFile(file);
          fileUrl = URL.createObjectURL(file);

          if (extractResult?.extracted_text) {
            submittedText = extractResult.extracted_text;
            submissionType = "ocr";
          } else {
            setError("Could not extract text from file. Please try text input instead.");
            onGradingComplete(null);
            return;
          }
        } catch (ocrError) {
          console.error("OCR error:", ocrError);
          setError("OCR processing failed. Please try text input instead.");
          onGradingComplete(null);
          return;
        }
      } else {
        submittedText = textInput;
      }

      const assignment = selectedAssignment && selectedAssignment !== generalEvaluationValue
        ? assignments.find(a => a.id === selectedAssignment)
        : null;

      const referenceAnswers = assignment?.reference_answers || [
        {
          question: "General evaluation",
          answer: "This is a general evaluation based on the subject matter.",
          points: 100
        }
      ];

      const gradingResult = await performAIGrading(
        submittedText,
        referenceAnswers,
        selectedSubject,
        selectedAssignment === generalEvaluationValue ? null : selectedAssignment,
        submissionType,
        fileUrl
      );

      onGradingComplete(gradingResult);
    } catch (err) {
      console.error("Grading error:", err);
      setError("An error occurred during grading. Please try again.");
      onGradingComplete(null);
    }
  };

  const performAIGrading = async (studentText, referenceAnswers, subjectId, assignmentId, submissionType, fileUrl) => {
    const subject = subjects.find((item) => item.id === subjectId);
    const assignment = assignmentId ? assignments.find((item) => item.id === assignmentId) : null;

    const result = await aiService.gradeSubmission({
      studentText,
      referenceAnswers,
      subjectName: subject?.name,
      assignmentTitle: assignment?.title,
    });

    const gradingRecord = await entities.GradingResult.create({
      assignment_id: assignmentId || "general",
      subject_id: subjectId,
      submission_type: submissionType,
      submission_text: studentText,
      submission_file_url: fileUrl,
      total_score: result.total_score,
      question_scores: result.question_scores,
      overall_feedback: result.overall_feedback,
      topic_performance: result.topic_performance || [],
      improvement_suggestions: result.improvement_suggestions,
      grading_date: new Date().toISOString(),
      attempt_number: 1
    });

    return { ...result, id: gradingRecord.id };
  };

  return (
    <Card className="bg-white/80 backdrop-blur-lg border-slate-200 shadow-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5 text-blue-600" />
          Submit Your Assignment
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="w-4 h-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label>Subject *</Label>
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject..." />
            </SelectTrigger>
            <SelectContent>
              {subjects.map(subject => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name} ({subject.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Assignment (Optional)</Label>
          <Select value={selectedAssignment} onValueChange={setSelectedAssignment}>
            <SelectTrigger>
              <SelectValue placeholder="General evaluation or select assignment..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={generalEvaluationValue}>General Evaluation</SelectItem>
              {assignments
                .filter(a => !selectedSubject || a.subject_id === selectedSubject)
                .map(assignment => (
                  <SelectItem key={assignment.id} value={assignment.id}>
                    {assignment.title}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <Tabs value={submissionMethod} onValueChange={setSubmissionMethod}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="text">
              <Type className="w-4 h-4 mr-2" />
              Type Answers
            </TabsTrigger>
            <TabsTrigger value="file">
              <FileText className="w-4 h-4 mr-2" />
              Upload File
            </TabsTrigger>
          </TabsList>

          <TabsContent value="text" className="space-y-4">
            {/* Grammar Check Toggle */}
            <div className="flex items-center justify-between p-4 rounded-lg bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200">
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-purple-600" />
                <div>
                  <Label htmlFor="grammar-check" className="cursor-pointer font-semibold">
                    Grammar Correction
                  </Label>
                  <p className="text-xs text-slate-600">
                    AI will review your text for errors before grading
                  </p>
                </div>
              </div>
              <Switch
                id="grammar-check"
                checked={grammarCheckEnabled}
                onCheckedChange={setGrammarCheckEnabled}
              />
            </div>

            <div className="space-y-2">
              <Label>Your Answers</Label>
              <Textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Paste or type your answers here...&#10;&#10;1. Answer to question 1...&#10;2. Answer to question 2...&#10;3. Answer to question 3..."
                className="min-h-[300px] font-mono text-sm"
              />
              <p className="text-xs text-slate-500">
                Tip: Clearly separate your answers for each question
              </p>
            </div>

            {/* Grammar Check Button */}
            {grammarCheckEnabled && textInput.trim() && !grammarSuggestions && (
              <Button
                onClick={handleGrammarCheck}
                variant="outline"
                className="w-full border-purple-300 text-purple-700 hover:bg-purple-50"
                disabled={isCheckingGrammar}
              >
                {isCheckingGrammar ? (
                  <>
                    <div className="w-4 h-4 mr-2 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                    Checking Grammar...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Check Grammar
                  </>
                )}
              </Button>
            )}

            {/* Grammar Suggestions */}
            {grammarSuggestions && (
              <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-300">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    Grammar Check Results
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-700 mb-2">
                      Overall Quality:
                    </p>
                    <p className="text-sm text-slate-600 bg-white/60 p-3 rounded-lg">
                      {grammarSuggestions.overall_quality}
                    </p>
                  </div>

                  {grammarSuggestions.errors_found && grammarSuggestions.errors_found.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold text-slate-700 mb-2">
                        Errors Found ({grammarSuggestions.errors_found.length}):
                      </p>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {grammarSuggestions.errors_found.map((error, idx) => (
                          <div key={idx} className="bg-white/60 p-3 rounded-lg text-xs">
                            <div className="flex items-start gap-2 mb-1">
                              <span className="font-semibold text-red-600">Original:</span>
                              <span className="text-slate-700">{error.original}</span>
                            </div>
                            <div className="flex items-start gap-2 mb-1">
                              <span className="font-semibold text-green-600">Correction:</span>
                              <span className="text-slate-700">{error.correction}</span>
                            </div>
                            <div className="text-slate-600">
                              <span className="font-semibold">Type:</span> {error.error_type} - {error.explanation}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button
                      onClick={applyGrammarCorrections}
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Apply All Corrections
                    </Button>
                    <Button
                      onClick={() => setGrammarSuggestions(null)}
                      variant="outline"
                      className="flex-1"
                    >
                      Keep Original
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="file" className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-blue-400 transition-colors">
              <Upload className="w-12 h-12 mx-auto mb-4 text-slate-400" />
              <Label htmlFor="file-upload" className="cursor-pointer">
                <span className="text-blue-600 font-semibold hover:text-blue-700">
                  Click to upload
                </span>
                <span className="text-slate-600"> or drag and drop</span>
              </Label>
              <Input
                id="file-upload"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                className="hidden"
              />
              <p className="text-xs text-slate-500 mt-2">
                PDF, JPEG, or PNG (max 10MB)
              </p>
              {file && (
                <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium text-blue-900">Uploaded: {file.name}</p>
                  <p className="text-xs text-blue-600">
                    {(file.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              )}
            </div>
            <Alert className="bg-blue-50 border-blue-200">
              <AlertDescription className="text-blue-900 text-sm">
                <strong>OCR Processing:</strong> We'll automatically extract text from your uploaded document using AI
              </AlertDescription>
            </Alert>
          </TabsContent>
        </Tabs>

        <Button
          onClick={handleSubmit}
          disabled={!selectedSubject || (submissionMethod === "text" && !textInput.trim()) || (submissionMethod === "file" && !file)}
          className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white py-6 text-lg"
          size="lg"
        >
          <Cpu className="w-5 h-5 mr-2" />
          Grade with AI
        </Button>
      </CardContent>
    </Card>
  );
}
