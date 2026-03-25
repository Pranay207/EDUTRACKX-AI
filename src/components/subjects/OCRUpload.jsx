import React, { useState } from "react";
import { entities, auth, appLogs } from "@/api";
import * as aiService from "@/api/aiService";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, Upload, Loader2, CheckCircle, FileImage } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function OCRUpload({ subjects, onClose }) {
  const [selectedSubject, setSelectedSubject] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [extractedData, setExtractedData] = useState(null);
  const [error, setError] = useState(null);

  const queryClient = useQueryClient();

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setError(null);
      setExtractedData(null);
    }
  };

  const handleUpload = async () => {
    if (!file || !selectedSubject) {
      setError("Please select a subject and file");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const result = await aiService.extractMarksFromFile(file);

      if (result?.marks?.length) {
        setExtractedData(result.marks);
      } else {
        setError("Could not extract marks from the image. Please try uploading a clearer image or add marks manually.");
      }
    } catch (err) {
      setError("Error processing file: " + err.message);
    }

    setUploading(false);
  };

  const handleSave = async () => {
    if (!extractedData) return;

    try {
      const marksToCreate = extractedData.map(mark => ({
        subject_id: selectedSubject,
        exam_type: mark.exam_type || "other",
        title: mark.title || "Imported Mark",
        marks_obtained: mark.marks_obtained,
        max_marks: mark.max_marks || 100,
        date: mark.date || new Date().toISOString().split('T')[0]
      }));

      await entities.Mark.bulkCreate(marksToCreate);
      queryClient.invalidateQueries({ queryKey: ['marks'] });
      onClose();
    } catch (err) {
      setError("Error saving marks: " + err.message);
    }
  };

  return (
    <Card className="bg-white/95 backdrop-blur-sm border-purple-300 shadow-xl">
      <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-blue-50">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-purple-600" />
            Upload Marks via OCR
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {!extractedData ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="subject">Select Subject</Label>
              <Select value={selectedSubject} onValueChange={setSelectedSubject}>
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

            <div className="space-y-2">
              <Label htmlFor="file">Upload Image/PDF</Label>
              <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-purple-400 transition-colors">
                <input
                  id="file"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <label htmlFor="file" className="cursor-pointer">
                  {file ? (
                    <div className="space-y-2">
                      <FileImage className="w-12 h-12 mx-auto text-purple-600" />
                      <p className="font-medium text-slate-900">{file.name}</p>
                      <p className="text-sm text-slate-600">Click to change file</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Upload className="w-12 h-12 mx-auto text-slate-400" />
                      <p className="font-medium text-slate-900">Click to upload</p>
                      <p className="text-sm text-slate-600">PNG, JPG or PDF (max 10MB)</p>
                    </div>
                  )}
                </label>
              </div>
            </div>

            <Alert>
              <AlertDescription>
                <strong>Tip:</strong> For best results, ensure the image is clear with visible marks, exam names, and dates.
              </AlertDescription>
            </Alert>
          </>
        ) : (
          <>
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <AlertDescription className="text-green-800">
                Successfully extracted {extractedData.length} mark(s)!
              </AlertDescription>
            </Alert>

            <div className="space-y-2 max-h-64 overflow-y-auto p-4 bg-slate-50 rounded-lg">
              {extractedData.map((mark, idx) => (
                <div key={idx} className="p-3 bg-white rounded border border-slate-200">
                  <p className="font-semibold text-slate-900">{mark.title || `Mark ${idx + 1}`}</p>
                  <div className="text-sm text-slate-600 mt-1">
                    <span>Score: {mark.marks_obtained}/{mark.max_marks || 100}</span>
                    <span className="mx-2">-</span>
                    <span>Type: {mark.exam_type || "other"}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>

      <CardFooter className="border-t flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        {!extractedData ? (
          <Button
            onClick={handleUpload}
            disabled={!file || !selectedSubject || uploading}
            className="bg-gradient-to-r from-purple-600 to-blue-600"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Extract Marks
              </>
            )}
          </Button>
        ) : (
          <Button
            onClick={handleSave}
            className="bg-gradient-to-r from-green-600 to-emerald-600"
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            Save All Marks
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
