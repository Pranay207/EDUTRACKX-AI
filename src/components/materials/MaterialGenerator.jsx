
import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import * as aiService from "@/api/aiService";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { X, Sparkles, Loader2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function MaterialGenerator({ subjects, marks, onClose }) {
  const [formData, setFormData] = useState({
    subject_id: "",
    type: "study_guide",
    topic: "",
    specific_areas: "",
    difficulty_level: "intermediate",
    length: "medium"
  });
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);

  const queryClient = useQueryClient();

  const handleGenerate = async () => {
    if (!formData.subject_id || !formData.topic) {
      setError("Please select a subject and enter a topic");
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const subject = subjects.find(s => s.id === formData.subject_id);
      const subjectMarks = marks.filter(m => m.subject_id === formData.subject_id);
      
      // Calculate performance for context
      const avgPerformance = subjectMarks.length > 0
        ? subjectMarks.reduce((sum, m) => sum + (m.marks_obtained / m.max_marks * 100), 0) / subjectMarks.length
        : 0;

      const weakAreas = avgPerformance < 75 ? "Based on your performance, focus on understanding core concepts" : "";

      let prompt = "";
      let responseSchema = {};

      // Different prompts based on material type
      switch (formData.type) {
        case "study_guide":
          prompt = `Create a comprehensive study guide for a ${formData.difficulty_level} level student.

Subject: ${subject.name}
Topic: ${formData.topic}
${formData.specific_areas ? `Focus on: ${formData.specific_areas}` : ""}
Student's average performance: ${avgPerformance.toFixed(1)}%
${weakAreas}

Create a detailed study guide with:
1. Key concepts and definitions
2. Important formulas or principles (if applicable)
3. Step-by-step explanations
4. Common mistakes to avoid
5. Practice tips
6. Real-world applications

Make it ${formData.length === "short" ? "concise (5-7 sections)" : formData.length === "medium" ? "moderate (8-12 sections)" : "comprehensives (12-15 sections)"}.

Return a JSON object with arrays of sections, key_takeaways, and additional_resources.`;

          responseSchema = {
            type: "object",
            properties: {
              sections: {
                type: "array",
                description: "Array of study guide sections",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string", description: "Section title" },
                    content: { type: "string", description: "Section content with explanations" },
                    examples: { 
                      type: "array", 
                      description: "Optional array of examples",
                      items: { type: "string" }
                    }
                  },
                  required: ["title", "content"]
                }
              },
              key_takeaways: { 
                type: "array", 
                description: "Important points to remember",
                items: { type: "string" }
              },
              additional_resources: { 
                type: "array", 
                description: "Recommended reading or resources",
                items: { type: "string" }
              }
            },
            required: ["sections", "key_takeaways"]
          };
          break;

        case "flashcards":
          prompt = `Create flashcards for a ${formData.difficulty_level} level student.

Subject: ${subject.name}
Topic: ${formData.topic}
${formData.specific_areas ? `Focus on: ${formData.specific_areas}` : ""}

Create ${formData.length === "short" ? "10-15" : formData.length === "medium" ? "20-25" : "30-40"} flashcards with:
- Clear, concise questions on the front
- Detailed answers on the back
- Mix of definition, concept, and application questions
- Include examples where helpful

Return a JSON object with a cards array.`;

          responseSchema = {
            type: "object",
            properties: {
              cards: {
                type: "array",
                description: "Array of flashcard objects",
                items: {
                  type: "object",
                  properties: {
                    front: { type: "string", description: "Question or prompt" },
                    back: { type: "string", description: "Answer or explanation" },
                    category: { type: "string", description: "Optional category" }
                  },
                  required: ["front", "back"]
                }
              }
            },
            required: ["cards"]
          };
          break;

        case "quiz":
          prompt = `Create a practice quiz for a ${formData.difficulty_level} level student.

Subject: ${subject.name}
Topic: ${formData.topic}
${formData.specific_areas ? `Focus on: ${formData.specific_areas}` : ""}

Create ${formData.length === "short" ? "5-8" : formData.length === "medium" ? "10-15" : "15-20"} multiple choice questions with:
- 4 options each (A, B, C, D)
- Clear correct answer (index 0-3)
- Detailed explanation for why the answer is correct
- Mix of recall, understanding, and application questions

Return a JSON object with a questions array.`;

          responseSchema = {
            type: "object",
            properties: {
              questions: {
                type: "array",
                description: "Array of quiz questions",
                items: {
                  type: "object",
                  properties: {
                    question: { type: "string", description: "The question text" },
                    options: { 
                      type: "array", 
                      description: "Array of 4 answer options",
                      items: { type: "string" },
                      minItems: 4,
                      maxItems: 4
                    },
                    correct_answer: { 
                      type: "number", 
                      description: "Index of correct answer (0-3)",
                      minimum: 0,
                      maximum: 3
                    },
                    explanation: { type: "string", description: "Why this answer is correct" },
                    difficulty: { 
                      type: "string", 
                      description: "Question difficulty",
                      enum: ["easy", "medium", "hard"]
                    }
                  },
                  required: ["question", "options", "correct_answer", "explanation"]
                }
              }
            },
            required: ["questions"]
          };
          break;

        case "summary":
          prompt = `Create a concise summary for a ${formData.difficulty_level} level student.

Subject: ${subject.name}
Topic: ${formData.topic}
${formData.specific_areas ? `Focus on: ${formData.specific_areas}` : ""}

Create a ${formData.length === "short" ? "brief" : formData.length === "medium" ? "moderate" : "detailed"} summary with:
- Main overview paragraph
- Key points list
- Important concepts with descriptions
- Quick reference facts

Return a JSON object with overview, key_points, important_concepts, and quick_facts.`;

          responseSchema = {
            type: "object",
            properties: {
              overview: { type: "string", description: "Main overview paragraph" },
              key_points: { 
                type: "array", 
                description: "List of key points",
                items: { type: "string" }
              },
              important_concepts: {
                type: "array",
                description: "Important concepts with descriptions",
                items: {
                  type: "object",
                  properties: {
                    concept: { type: "string", description: "Concept name" },
                    description: { type: "string", description: "Concept explanation" }
                  },
                  required: ["concept", "description"]
                }
              },
              quick_facts: { 
                type: "array", 
                description: "Quick reference facts",
                items: { type: "string" }
              }
            },
            required: ["overview", "key_points"]
          };
          break;
      }

      // Generate content using AI
      const aiResponse = await aiService.generateStudyMaterial({
        prompt,
        schema: responseSchema,
      });

      // Validate the response structure
      if (!aiResponse || typeof aiResponse !== 'object') {
        throw new Error("Invalid AI response format");
      }

      // Save to database
      await entities.StudyMaterial.create({
        subject_id: formData.subject_id,
        type: formData.type,
        title: `${formData.topic} - ${formData.type.replace('_', ' ')}`,
        topic: formData.topic,
        content: aiResponse,
        difficulty_level: formData.difficulty_level,
        is_favorite: false,
        last_accessed: new Date().toISOString()
      });

      queryClient.invalidateQueries({ queryKey: ['study-materials'] });
      onClose();
    } catch (err) {
      console.error("Generation error:", err);
      setError("Failed to generate material: " + err.message);
    }

    setGenerating(false);
  };

  return (
    <Card className="bg-white/95 backdrop-blur-sm shadow-2xl max-w-3xl mx-auto">
      <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-blue-50">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-purple-600" />
            AI Study Material Generator
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="w-4 h-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Material Type Selection */}
        <div className="space-y-3">
          <Label>Material Type *</Label>
          <RadioGroup value={formData.type} onValueChange={(value) => setFormData({...formData, type: value})}>
            <div className="grid grid-cols-2 gap-3">
              <label className={`flex items-center space-x-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${formData.type === 'study_guide' ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
                <RadioGroupItem value="study_guide" />
                <div>
                  <p className="font-semibold">Study Guide</p>
                  <p className="text-xs text-gray-600">Comprehensive overview</p>
                </div>
              </label>
              
              <label className={`flex items-center space-x-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${formData.type === 'flashcards' ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
                <RadioGroupItem value="flashcards" />
                <div>
                  <p className="font-semibold">Flashcards</p>
                  <p className="text-xs text-gray-600">Quick review cards</p>
                </div>
              </label>
              
              <label className={`flex items-center space-x-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${formData.type === 'quiz' ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
                <RadioGroupItem value="quiz" />
                <div>
                  <p className="font-semibold">Practice Quiz</p>
                  <p className="text-xs text-gray-600">Test your knowledge</p>
                </div>
              </label>
              
              <label className={`flex items-center space-x-2 p-4 rounded-lg border-2 cursor-pointer transition-all ${formData.type === 'summary' ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
                <RadioGroupItem value="summary" />
                <div>
                  <p className="font-semibold">Summary</p>
                  <p className="text-xs text-gray-600">Concise key points</p>
                </div>
              </label>
            </div>
          </RadioGroup>
        </div>

        {/* Subject Selection */}
        <div className="space-y-2">
          <Label htmlFor="subject">Subject *</Label>
          <Select value={formData.subject_id} onValueChange={(value) => setFormData({...formData, subject_id: value})}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a subject" />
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

        {/* Topic Input */}
        <div className="space-y-2">
          <Label htmlFor="topic">Topic *</Label>
          <Input
            id="topic"
            value={formData.topic}
            onChange={(e) => setFormData({...formData, topic: e.target.value})}
            placeholder="e.g., Binary Search Trees, Photosynthesis, Newton's Laws"
          />
        </div>

        {/* Specific Areas */}
        <div className="space-y-2">
          <Label htmlFor="specific_areas">Specific Areas to Focus On (Optional)</Label>
          <Textarea
            id="specific_areas"
            value={formData.specific_areas}
            onChange={(e) => setFormData({...formData, specific_areas: e.target.value})}
            placeholder="e.g., tree traversal algorithms, insertion and deletion operations"
            rows={3}
          />
        </div>

        {/* Difficulty and Length */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="difficulty">Difficulty Level</Label>
            <Select value={formData.difficulty_level} onValueChange={(value) => setFormData({...formData, difficulty_level: value})}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="length">Content Length</Label>
            <Select value={formData.length} onValueChange={(value) => setFormData({...formData, length: value})}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="short">Short</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="long">Long</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Alert className="bg-blue-50 border-blue-200">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <AlertDescription className="text-blue-900">
            <strong>AI-Powered:</strong> Your material will be personalized based on your performance in this subject.
          </AlertDescription>
        </Alert>
      </CardContent>

      <CardFooter className="border-t flex justify-end gap-3">
        <Button variant="outline" onClick={onClose} disabled={generating}>
          Cancel
        </Button>
        <Button
          onClick={handleGenerate}
          disabled={generating || !formData.subject_id || !formData.topic}
          className="bg-gradient-to-r from-purple-600 to-blue-600"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-2" />
              Generate Material
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
