import React, { useEffect, useState } from "react";
import { entities } from "@/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  Sparkles, BookOpen, CreditCard, FileText, 
  Brain, Star, Trash2, Eye, Clock, Video
} from "lucide-react";
import MaterialGenerator from "../components/materials/MaterialGenerator";
import StudyGuideView from "../components/materials/StudyGuideView";
import FlashcardsView from "../components/materials/FlashcardsView";
import QuizView from "../components/materials/QuizView";
import { format } from "date-fns";
import { useAuth } from "@/lib/AuthContext";
import { filterLiveClassesForRole, formatLiveClassDateTime, hasRecording, sortLiveClassesByStart } from "@/lib/liveClasses";

function getHiddenMaterialsKey(email) {
  return `edutrackx_hidden_study_materials_${email || "student"}`;
}

function readHiddenMaterialIds(email) {
  if (typeof window === "undefined") return [];

  try {
    const stored = window.localStorage.getItem(getHiddenMaterialsKey(email));
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeHiddenMaterialIds(email, ids) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    getHiddenMaterialsKey(email),
    JSON.stringify(ids.filter(Boolean))
  );
}

function getMaterialKey(material) {
  return (
    material?.id ??
    [
      material?.title ?? "",
      material?.topic ?? "",
      material?.type ?? "",
      material?.last_accessed ?? material?.created_date ?? "",
    ].join("::")
  );
}

export default function StudyMaterials() {
  const { user } = useAuth();
  const storageEmail = user?.email || "student";
  const [showGenerator, setShowGenerator] = useState(false);
  const [viewingMaterial, setViewingMaterial] = useState(null);
  const [filterType, setFilterType] = useState("all");
  const [hiddenMaterialIds, setHiddenMaterialIds] = useState(() => readHiddenMaterialIds(storageEmail));

  const queryClient = useQueryClient();

  useEffect(() => {
    setHiddenMaterialIds(readHiddenMaterialIds(storageEmail));
  }, [storageEmail]);

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: () => entities.Subject.list(),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ['marks'],
    queryFn: () => entities.Mark.list('-date'),
    initialData: [],
  });

  const { data: materials = [] } = useQuery({
    queryKey: ['study-materials'],
    queryFn: () => entities.StudyMaterial.list('-created_date'),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ['enrollments'],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const { data: liveClasses = [] } = useQuery({
    queryKey: ['live-classes'],
    queryFn: () => entities.LiveClass.list('-created_date'),
    initialData: [],
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.StudyMaterial.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-materials'] });
    },
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: ({ id, isFavorite }) => 
      entities.StudyMaterial.update(id, { is_favorite: !isFavorite }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-materials'] });
    },
  });

  const updateAccessMutation = useMutation({
    mutationFn: (id) => 
      entities.StudyMaterial.update(id, { last_accessed: new Date().toISOString() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-materials'] });
    },
  });

  const handleViewMaterial = (material) => {
    setViewingMaterial(material);
    if (material.id) {
      updateAccessMutation.mutate(material.id);
    }
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this study material?")) {
      const nextHiddenIds = [...new Set([...hiddenMaterialIds, id].filter(Boolean))];
      setHiddenMaterialIds(nextHiddenIds);
      writeHiddenMaterialIds(storageEmail, nextHiddenIds);
      deleteMutation.mutate(id);
    }
  };

  const getSubjectName = (subjectId) => {
    return subjects.find(s => s.id === subjectId)?.name || "Unknown";
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case "study_guide": return <BookOpen className="w-4 h-4" />;
      case "flashcards": return <CreditCard className="w-4 h-4" />;
      case "quiz": return <Brain className="w-4 h-4" />;
      case "summary": return <FileText className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const getTypeColor = (type) => {
    switch (type) {
      case "study_guide": return "bg-blue-100 text-blue-700 border-blue-200";
      case "flashcards": return "bg-purple-100 text-purple-700 border-purple-200";
      case "quiz": return "bg-green-100 text-green-700 border-green-200";
      case "summary": return "bg-orange-100 text-orange-700 border-orange-200";
      default: return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  const visibleMaterials = materials.filter(
    (material) => !hiddenMaterialIds.includes(getMaterialKey(material))
  );

  const filteredMaterials = filterType === "all"
    ? visibleMaterials
    : visibleMaterials.filter(m => m.type === filterType);
  const recordingMaterials = sortLiveClassesByStart(
    filterLiveClassesForRole({
      liveClasses,
      role: user?.role,
      user,
      subjects,
      enrollments,
    }).filter((liveClass) => hasRecording(liveClass))
  ).reverse();

  const materialCounts = {
    all: visibleMaterials.length,
    study_guide: visibleMaterials.filter(m => m.type === "study_guide").length,
    flashcards: visibleMaterials.filter(m => m.type === "flashcards").length,
    quiz: visibleMaterials.filter(m => m.type === "quiz").length,
    summary: visibleMaterials.filter(m => m.type === "summary").length,
  };

  // Material Viewer Component
  if (viewingMaterial) {
    return (
      <div className="space-y-6">
        <Button 
          variant="outline" 
          onClick={() => setViewingMaterial(null)}
          className="mb-4"
        >
          Back to Materials
        </Button>
        
        {viewingMaterial.type === "study_guide" && (
          <StudyGuideView material={viewingMaterial} subject={subjects.find(s => s.id === viewingMaterial.subject_id)} />
        )}
        
        {viewingMaterial.type === "flashcards" && (
          <FlashcardsView material={viewingMaterial} subject={subjects.find(s => s.id === viewingMaterial.subject_id)} />
        )}
        
        {viewingMaterial.type === "quiz" && (
          <QuizView material={viewingMaterial} subject={subjects.find(s => s.id === viewingMaterial.subject_id)} />
        )}
        
        {viewingMaterial.type === "summary" && (
          <StudyGuideView material={viewingMaterial} subject={subjects.find(s => s.id === viewingMaterial.subject_id)} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
            AI Study Materials
          </h1>
          <p className="text-gray-600 mt-1">Generate personalized study guides, flashcards, and quizzes</p>
        </div>
        <Button
          onClick={() => setShowGenerator(true)}
          className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-lg"
        >
          <Sparkles className="w-4 h-4 mr-2" />
          Generate New Material
        </Button>
      </div>

      {/* Generator Modal */}
      {showGenerator && (
        <MaterialGenerator
          subjects={subjects}
          marks={marks}
          onClose={() => setShowGenerator(false)}
        />
      )}

      {/* Filters */}
      <Card className="p-4 bg-white/80 backdrop-blur-sm">
        <Tabs value={filterType} onValueChange={setFilterType}>
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="all">
              All ({materialCounts.all})
            </TabsTrigger>
            <TabsTrigger value="study_guide">
              <BookOpen className="w-4 h-4 mr-2" />
              Guides ({materialCounts.study_guide})
            </TabsTrigger>
            <TabsTrigger value="flashcards">
              <CreditCard className="w-4 h-4 mr-2" />
              Flashcards ({materialCounts.flashcards})
            </TabsTrigger>
            <TabsTrigger value="quiz">
              <Brain className="w-4 h-4 mr-2" />
              Quizzes ({materialCounts.quiz})
            </TabsTrigger>
            <TabsTrigger value="summary">
              <FileText className="w-4 h-4 mr-2" />
              Summaries ({materialCounts.summary})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </Card>

      {/* Materials Grid */}
      {recordingMaterials.length > 0 ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Video className="w-5 h-5 text-blue-600" />
              Class Recordings
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {recordingMaterials.slice(0, 6).map((recording) => (
              <div key={recording.id} className="rounded-xl border border-slate-200 p-4">
                <p className="font-semibold text-slate-900">{recording.topic || recording.subject_name || "Class Recording"}</p>
                <p className="mt-1 text-sm text-slate-500">{recording.subject_name || "Subject"}</p>
                <p className="mt-2 text-sm text-slate-500">{formatLiveClassDateTime(recording)}</p>
                <Button asChild variant="outline" className="mt-4 w-full">
                  <a href={recording.recording_url} target="_blank" rel="noreferrer">
                    <Eye className="w-4 h-4 mr-2" />
                    Watch Recording
                  </a>
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {filteredMaterials.length === 0 ? (
        <Card className="p-12 text-center">
          <Sparkles className="w-16 h-16 mx-auto mb-4 text-purple-400" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Materials Yet</h3>
          <p className="text-gray-600 mb-4">
            Generate your first AI-powered study material to get started
          </p>
          <Button
            onClick={() => setShowGenerator(true)}
            className="bg-gradient-to-r from-purple-600 to-blue-600"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Generate Material
          </Button>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map(material => {
            const subject = subjects.find(s => s.id === material.subject_id);
            
            return (
              <Card 
                key={getMaterialKey(material)}
                className="bg-white hover:shadow-xl transition-all duration-300 cursor-pointer group"
                onClick={() => handleViewMaterial(material)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between mb-2">
                    <Badge variant="outline" className={getTypeColor(material.type)}>
                      {getTypeIcon(material.type)}
                      <span className="ml-1 capitalize">{material.type.replace('_', ' ')}</span>
                    </Badge>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => toggleFavoriteMutation.mutate({ 
                          id: material.id ?? getMaterialKey(material), 
                          isFavorite: material.is_favorite 
                        })}
                      >
                        <Star 
                          className={`w-4 h-4 ${material.is_favorite ? 'fill-yellow-400 text-yellow-400' : ''}`} 
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-500"
                        onClick={() => handleDelete(getMaterialKey(material))}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <CardTitle className="text-lg line-clamp-2">
                    {material.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: subject?.color }}
                      />
                      <span className="text-sm font-medium text-gray-900">
                        {getSubjectName(material.subject_id)}
                      </span>
                    </div>
                    
                    {material.topic && (
                      <p className="text-sm text-gray-600 line-clamp-2">
                        Topic: {material.topic}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t">
                      <Badge variant="secondary" className="text-xs">
                        {material.difficulty_level}
                      </Badge>
                      {material.last_accessed && (
                        <div className="flex items-center gap-1 text-xs text-gray-500">
                          <Clock className="w-3 h-3" />
                          {format(new Date(material.last_accessed), 'MMM d')}
                        </div>
                      )}
                    </div>

                    <Button 
                      className="w-full mt-2 group-hover:bg-purple-600 group-hover:text-white transition-colors"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleViewMaterial(material);
                      }}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      View Material
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
