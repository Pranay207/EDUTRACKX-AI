const JSON_HEADERS = {
  "Content-Type": "application/json",
};

async function parseApiResponse(response) {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload?.error || "AI request failed.");
  }

  return payload;
}

async function postJson(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });

  return parseApiResponse(response);
}

async function postFile(path, { file, prompt, schema, systemPrompt }) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("prompt", prompt);
  formData.append("schema", JSON.stringify(schema));
  if (systemPrompt) {
    formData.append("systemPrompt", systemPrompt);
  }

  const response = await fetch(path, {
    method: "POST",
    body: formData,
  });

  return parseApiResponse(response);
}

export async function requestStructuredAI({ prompt, schema, systemPrompt }) {
  const payload = await postJson("/api/ai/structured", {
    prompt,
    schema,
    systemPrompt,
  });

  return payload.result;
}

export async function requestTextAI({ prompt, systemPrompt }) {
  const payload = await postJson("/api/ai/text", {
    prompt,
    systemPrompt,
  });

  return payload.result;
}

export async function generateStudyRecommendations(studentData) {
  return requestStructuredAI({
    systemPrompt:
      "You are an academic planning assistant. Return only structured JSON that matches the schema.",
    prompt: `Create a personalized weekly study plan for this student.

Student performance data:
${JSON.stringify(studentData, null, 2)}

Requirements:
1. Provide a weekly goal.
2. Recommend realistic total study hours.
3. Create daily plans for Monday to Sunday with 2-3 sessions per day where appropriate.
4. Prioritize weaker subjects or subjects with less study time.
5. Include focused, actionable study tips.`,
    schema: {
      type: "object",
      properties: {
        weeklyGoal: { type: "string" },
        totalHoursRecommended: { type: "number" },
        dailyPlans: {
          type: "array",
          items: {
            type: "object",
            properties: {
              day: { type: "string" },
              sessions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    time: { type: "string" },
                    subject: { type: "string" },
                    duration: { type: "number" },
                    focus: { type: "string" },
                    priority: {
                      type: "string",
                      enum: ["low", "medium", "high"],
                    },
                  },
                  required: ["time", "subject", "duration", "focus", "priority"],
                  additionalProperties: false,
                },
              },
            },
            required: ["day", "sessions"],
            additionalProperties: false,
          },
        },
        tips: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["weeklyGoal", "totalHoursRecommended", "dailyPlans", "tips"],
      additionalProperties: false,
    },
  });
}

export async function analyzeAcademicPerformance(studentData) {
  return requestStructuredAI({
    systemPrompt:
      "You are an academic advisor. Analyze the student's data and return concise, actionable JSON.",
    prompt: `Analyze this student's academic performance.

Student data:
${JSON.stringify(studentData, null, 2)}

Provide:
1. Key strengths
2. Areas for improvement
3. Actionable recommendations
4. One motivational insight`,
    schema: {
      type: "object",
      properties: {
        strengths: { type: "array", items: { type: "string" } },
        improvements: { type: "array", items: { type: "string" } },
        recommendations: { type: "array", items: { type: "string" } },
        motivation: { type: "string" },
      },
      required: ["strengths", "improvements", "recommendations", "motivation"],
      additionalProperties: false,
    },
  });
}

export async function generateAIIntervention(studentData) {
  return requestStructuredAI({
    systemPrompt:
      "You are an academic risk detection assistant. Return structured JSON only.",
    prompt: `Generate an academic intervention for this student:

${JSON.stringify(studentData, null, 2)}

Provide:
1. Predicted grade
2. Severity
3. Short intervention message
4. Specific suggestions`,
    schema: {
      type: "object",
      properties: {
        predicted_grade: { type: "string" },
        severity: {
          type: "string",
          enum: ["low", "medium", "high", "critical"],
        },
        message: { type: "string" },
        suggestions: { type: "array", items: { type: "string" } },
      },
      required: ["predicted_grade", "severity", "message", "suggestions"],
      additionalProperties: false,
    },
  });
}

export async function generateMotivationMessage(studentData) {
  return requestStructuredAI({
    systemPrompt:
      "You are a supportive academic coach. Return JSON with a title, message, and suggestions.",
    prompt: `Generate a personalized motivation or study tip message for this student:

${JSON.stringify(studentData, null, 2)}`,
    schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        message: { type: "string" },
        suggestions: { type: "array", items: { type: "string" } },
      },
      required: ["title", "message", "suggestions"],
      additionalProperties: false,
    },
  });
}

export async function chatWithStudyAssistant({ context, messages, input }) {
  return requestTextAI({
    systemPrompt:
      "You are a helpful AI study assistant. Be encouraging, concise, and actionable.",
    prompt: `Student context:
${JSON.stringify(context, null, 2)}

Conversation history:
${messages.map((message) => `${message.role}: ${message.content}`).join("\n")}

Student question:
${input}`,
  });
}

export async function generateGradePrediction(studentData) {
  return requestStructuredAI({
    systemPrompt:
      "You are a grade prediction assistant. Return realistic structured predictions based on the student's assessment history.",
    prompt: `Predict the student's final grade based on this data:

${JSON.stringify(studentData, null, 2)}`,
    schema: {
      type: "object",
      properties: {
        predicted_percentage: { type: "number" },
        predicted_grade: { type: "string" },
        predicted_gpa: { type: "number" },
        confidence: { type: "string", enum: ["low", "medium", "high"] },
        trend: { type: "string", enum: ["improving", "stable", "declining"] },
        recommendations: { type: "array", items: { type: "string" } },
        grade_targets: {
          type: "object",
          properties: {
            for_a: { type: "string" },
            for_b: { type: "string" },
            for_c: { type: "string" },
          },
          required: ["for_a", "for_b", "for_c"],
          additionalProperties: false,
        },
        risk_level: {
          type: "string",
          enum: ["low", "medium", "high", "critical"],
        },
        summary: { type: "string" },
      },
      required: [
        "predicted_percentage",
        "predicted_grade",
        "predicted_gpa",
        "confidence",
        "trend",
        "recommendations",
        "grade_targets",
        "risk_level",
        "summary",
      ],
      additionalProperties: false,
    },
  });
}

export async function generateAcademicReport(academicData) {
  return requestStructuredAI({
    systemPrompt:
      "You are an academic advisor generating a structured progress report.",
    prompt: `Generate a structured academic progress report from this data:

${JSON.stringify(academicData, null, 2)}`,
    schema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        overall_performance: {
          type: "object",
          properties: {
            current_gpa: { type: "string" },
            predicted_gpa: { type: "string" },
            confidence: { type: "string", enum: ["low", "medium", "high"] },
            trend: { type: "string", enum: ["improving", "stable", "declining"] },
            analysis: { type: "string" },
          },
          required: ["current_gpa", "trend", "analysis"],
          additionalProperties: false,
        },
        subject_analysis: {
          type: "array",
          items: {
            type: "object",
            properties: {
              subject: { type: "string" },
              performance_level: {
                type: "string",
                enum: ["excellent", "good", "average", "needs_improvement", "critical"],
              },
              analysis: { type: "string" },
              strengths: { type: "array", items: { type: "string" } },
              improvements: { type: "array", items: { type: "string" } },
            },
            required: ["subject", "performance_level", "analysis"],
            additionalProperties: false,
          },
        },
        strengths: { type: "array", items: { type: "string" } },
        areas_for_improvement: { type: "array", items: { type: "string" } },
        recommendations: {
          type: "array",
          items: {
            type: "object",
            properties: {
              category: {
                type: "string",
                enum: ["study_habits", "time_management", "course_selection", "exam_preparation", "general"],
              },
              priority: { type: "string", enum: ["high", "medium", "low"] },
              recommendation: { type: "string" },
            },
            required: ["category", "priority", "recommendation"],
            additionalProperties: false,
          },
        },
        action_plan: {
          type: "object",
          properties: {
            immediate: { type: "array", items: { type: "string" } },
            short_term: { type: "array", items: { type: "string" } },
            long_term: { type: "array", items: { type: "string" } },
          },
          required: ["immediate", "short_term", "long_term"],
          additionalProperties: false,
        },
        motivation: { type: "string" },
      },
      required: [
        "summary",
        "overall_performance",
        "subject_analysis",
        "strengths",
        "areas_for_improvement",
        "recommendations",
        "action_plan",
        "motivation",
      ],
      additionalProperties: false,
    },
  });
}

export async function explainQuestionMistake(questionData) {
  return requestStructuredAI({
    systemPrompt:
      "You are an educational tutor explaining mistakes clearly and supportively.",
    prompt: `Explain this student's mistake in detail:

${JSON.stringify(questionData, null, 2)}`,
    schema: {
      type: "object",
      properties: {
        detailed_explanation: { type: "string" },
        key_concepts_missed: { type: "array", items: { type: "string" } },
        why_reference_is_correct: { type: "string" },
        study_tips: { type: "array", items: { type: "string" } },
        related_topics: { type: "array", items: { type: "string" } },
      },
      required: [
        "detailed_explanation",
        "key_concepts_missed",
        "why_reference_is_correct",
        "study_tips",
        "related_topics",
      ],
      additionalProperties: false,
    },
  });
}

export async function reviewSubmissionGrammar(text) {
  return requestStructuredAI({
    systemPrompt:
      "You are a grammar and writing assistant. Return structured corrections only.",
    prompt: `Review this student submission for grammar, spelling, and clarity:

${text}`,
    schema: {
      type: "object",
      properties: {
        corrected_text: { type: "string" },
        errors_found: {
          type: "array",
          items: {
            type: "object",
            properties: {
              original: { type: "string" },
              correction: { type: "string" },
              explanation: { type: "string" },
              error_type: { type: "string" },
            },
            required: ["original", "correction", "explanation", "error_type"],
            additionalProperties: false,
          },
        },
        overall_quality: { type: "string" },
      },
      required: ["corrected_text", "errors_found", "overall_quality"],
      additionalProperties: false,
    },
  });
}

export async function gradeSubmission({
  studentText,
  referenceAnswers,
  subjectName,
  assignmentTitle,
}) {
  return requestStructuredAI({
    systemPrompt:
      "You are an expert academic grader. Evaluate the submission carefully and return structured grading output.",
    prompt: `Grade this submission.

Subject: ${subjectName || "Unknown subject"}
Assignment: ${assignmentTitle || "General evaluation"}

Student submission:
${studentText}

Reference answers:
${JSON.stringify(referenceAnswers, null, 2)}`,
    schema: {
      type: "object",
      properties: {
        total_score: { type: "number" },
        question_scores: {
          type: "array",
          items: {
            type: "object",
            properties: {
              question_number: { type: "number" },
              question: { type: "string" },
              student_answer: { type: "string" },
              reference_answer: { type: "string" },
              score: { type: "number" },
              max_score: { type: "number" },
              similarity: { type: "number" },
              feedback: { type: "string" },
              strengths: { type: "array", items: { type: "string" } },
              improvements: { type: "array", items: { type: "string" } },
            },
            required: [
              "question_number",
              "question",
              "student_answer",
              "reference_answer",
              "score",
              "max_score",
              "similarity",
              "feedback",
              "strengths",
              "improvements",
            ],
            additionalProperties: false,
          },
        },
        overall_feedback: { type: "string" },
        topic_performance: {
          type: "array",
          items: {
            type: "object",
            properties: {
              topic: { type: "string" },
              score: { type: "number" },
            },
            required: ["topic", "score"],
            additionalProperties: false,
          },
        },
        improvement_suggestions: { type: "array", items: { type: "string" } },
      },
      required: ["total_score", "question_scores", "overall_feedback", "topic_performance", "improvement_suggestions"],
      additionalProperties: false,
    },
  });
}

export async function generateStudyMaterial(materialRequest) {
  return requestStructuredAI({
    systemPrompt:
      "You are an academic content generator. Create learning material and return JSON that matches the schema exactly.",
    prompt: materialRequest.prompt,
    schema: materialRequest.schema,
  });
}

export async function extractMarksFromFile(file) {
  const payload = await postFile("/api/ai/extract-file", {
    file,
    systemPrompt:
      "You are an OCR assistant for academic marksheets. Extract marks accurately and return JSON only.",
    prompt:
      "Extract exam marks from this file. Return each mark with exam_type, title, marks_obtained, max_marks, and date when available.",
    schema: {
      type: "object",
      properties: {
        marks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              exam_type: { type: "string" },
              title: { type: "string" },
              marks_obtained: { type: "number" },
              max_marks: { type: "number" },
              date: { type: "string" },
            },
            required: ["exam_type", "title", "marks_obtained", "max_marks", "date"],
            additionalProperties: false,
          },
        },
      },
      required: ["marks"],
      additionalProperties: false,
    },
  });

  return payload.result ?? payload.output;
}

export async function extractTextFromFile(file) {
  const payload = await postFile("/api/ai/extract-file", {
    file,
    systemPrompt:
      "You are an OCR assistant extracting readable academic document text.",
    prompt: "Extract all readable text from this file.",
    schema: {
      type: "object",
      properties: {
        extracted_text: { type: "string" },
      },
      required: ["extracted_text"],
      additionalProperties: false,
    },
  });

  return payload.result ?? payload.output;
}
