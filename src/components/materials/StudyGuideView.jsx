import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Lightbulb, CheckCircle, AlertCircle } from "lucide-react";

export default function StudyGuideView({ material, subject }) {
  const content = material.content;

  // Safety check
  if (!content || typeof content !== 'object') {
    return (
      <Card className="bg-red-50 border-red-200">
        <CardContent className="p-6 text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-3 text-red-600" />
          <p className="text-red-900 font-semibold">Error Loading Study Material</p>
          <p className="text-red-700 text-sm mt-2">The content format is invalid or corrupted.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: subject?.color || '#3B82F6' }}
                />
                <Badge variant="outline">{subject?.name || 'Unknown Subject'}</Badge>
                <Badge className="bg-purple-100 text-purple-700">
                  {material.type?.replace('_', ' ') || 'Study Material'}
                </Badge>
              </div>
              <CardTitle className="text-2xl">{material.title || 'Untitled'}</CardTitle>
              {material.topic && (
                <p className="text-gray-600 mt-2">Topic: {material.topic}</p>
              )}
            </div>
            <Badge variant="secondary">{material.difficulty_level || 'intermediate'}</Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Summary Overview (for summary type) */}
      {material.type === "summary" && content.overview && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" />
              Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{content.overview}</p>
          </CardContent>
        </Card>
      )}

      {/* Study Guide Sections */}
      {content.sections && Array.isArray(content.sections) && content.sections.length > 0 && (
        <div className="space-y-4">
          {content.sections.map((section, idx) => (
            <Card key={idx} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-sm font-bold">
                    {idx + 1}
                  </span>
                  {section.title || `Section ${idx + 1}`}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="prose prose-sm max-w-none">
                  <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {section.content || 'No content available'}
                  </p>
                </div>
                
                {section.examples && Array.isArray(section.examples) && section.examples.length > 0 && (
                  <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                      <Lightbulb className="w-4 h-4" />
                      Examples:
                    </p>
                    <ul className="space-y-2">
                      {section.examples.map((example, eidx) => (
                        <li key={eidx} className="text-sm text-blue-800 flex items-start gap-2">
                          <span>•</span>
                          <span>{example}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Important Concepts (for summary) */}
      {content.important_concepts && Array.isArray(content.important_concepts) && content.important_concepts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-yellow-600" />
              Important Concepts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {content.important_concepts.map((concept, idx) => (
                <div key={idx} className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <h4 className="font-bold text-yellow-900 mb-2">{concept.concept || 'Concept'}</h4>
                  <p className="text-yellow-800 text-sm">{concept.description || 'No description available'}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Key Points */}
      {content.key_points && Array.isArray(content.key_points) && content.key_points.length > 0 && (
        <Card className="bg-green-50 border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-900">
              <CheckCircle className="w-5 h-5" />
              Key Points to Remember
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {content.key_points.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2 text-green-800">
                  <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Key Takeaways */}
      {content.key_takeaways && Array.isArray(content.key_takeaways) && content.key_takeaways.length > 0 && (
        <Card className="bg-green-50 border-green-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-900">
              <CheckCircle className="w-5 h-5" />
              Key Takeaways
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {content.key_takeaways.map((takeaway, idx) => (
                <li key={idx} className="flex items-start gap-2 text-green-800">
                  <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{takeaway}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Quick Facts */}
      {content.quick_facts && Array.isArray(content.quick_facts) && content.quick_facts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-purple-600" />
              Quick Facts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-3">
              {content.quick_facts.map((fact, idx) => (
                <div key={idx} className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                  <p className="text-sm text-purple-900">{fact}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Additional Resources */}
      {content.additional_resources && Array.isArray(content.additional_resources) && content.additional_resources.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" />
              Additional Resources
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {content.additional_resources.map((resource, idx) => (
                <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                  <span className="text-blue-600">→</span>
                  <span>{resource}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Debug Info - Show if content is empty */}
      {(!content.sections || content.sections.length === 0) && 
       (!content.overview) && 
       (!content.key_points || content.key_points.length === 0) &&
       (!content.key_takeaways || content.key_takeaways.length === 0) && (
        <Card className="bg-yellow-50 border-yellow-200">
          <CardContent className="p-6 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 text-yellow-600" />
            <p className="text-yellow-900 font-semibold">No Content Available</p>
            <p className="text-yellow-700 text-sm mt-2">
              This study material appears to be empty. Try regenerating it.
            </p>
            <details className="mt-4 text-left">
              <summary className="cursor-pointer text-sm text-yellow-800 hover:text-yellow-900">
                Show debug info
              </summary>
              <pre className="mt-2 p-3 bg-white rounded text-xs overflow-auto max-h-40">
                {JSON.stringify(content, null, 2)}
              </pre>
            </details>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
