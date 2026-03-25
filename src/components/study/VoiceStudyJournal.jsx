import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mic, MicOff, Save, Sparkles, Volume2 } from "lucide-react";
import { format } from "date-fns";
import { entities } from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function getRecognitionClass() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function VoiceStudyJournal({ subjects = [], studySessions = [] }) {
  const queryClient = useQueryClient();
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);

  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const recognitionSupported = Boolean(getRecognitionClass());

  const voiceEntries = useMemo(
    () =>
      [...studySessions]
        .filter((session) => String(session.type || "").toLowerCase() === "voice_journal")
        .sort((left, right) => String(right.date || right.created_date || "").localeCompare(String(left.date || left.created_date || ""))),
    [studySessions]
  );

  const saveMutation = useMutation({
    mutationFn: (payload) => entities.StudySession.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["study-sessions"] });
      setTitle("");
      setTranscript("");
      setElapsedSeconds(0);
      setStatusMessage("Voice journal saved.");
      setErrorMessage("");
    },
    onError: (error) => {
      setErrorMessage(error?.message || "Failed to save the voice journal.");
    },
  });

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore stop errors on cleanup
        }
      }

      if (timerRef.current) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors when already stopped
      }
    }

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setIsRecording(false);
  };

  const startRecording = () => {
    setErrorMessage("");
    setStatusMessage("");

    const RecognitionClass = getRecognitionClass();
    if (!RecognitionClass) {
      setErrorMessage("Voice transcription is not supported in this browser. You can still paste notes manually.");
      return;
    }

    const recognition = new RecognitionClass();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let nextTranscript = "";

      for (let index = 0; index < event.results.length; index += 1) {
        nextTranscript += event.results[index][0]?.transcript || "";
      }

      setTranscript(nextTranscript.trim());
    };

    recognition.onerror = (event) => {
      setErrorMessage(`Voice recognition error: ${event.error}`);
      stopRecording();
    };

    recognition.onend = () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
    setStatusMessage("Listening... speak naturally and your notes will be transcribed.");

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((current) => current + 1);
    }, 1000);
  };

  const handleSave = () => {
    if (!subjectId) {
      setErrorMessage("Select a subject before saving your journal.");
      return;
    }

    if (!transcript.trim()) {
      setErrorMessage("Record or enter a transcript before saving.");
      return;
    }

    saveMutation.mutate({
      subject_id: subjectId,
      duration_minutes: Math.max(1, Math.round(elapsedSeconds / 60) || 1),
      date: format(new Date(), "yyyy-MM-dd"),
      type: "voice_journal",
      focus_score: 8,
      topics_covered: title.trim() || "Voice reflection",
      notes: transcript.trim(),
    });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
      <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="h-5 w-5 text-purple-600" />
            Voice Study Journal
          </CardTitle>
          <CardDescription>
            Record a quick reflection after class, auto-transcribe it, and save it under the right subject.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!recognitionSupported ? (
            <Alert className="border-amber-300 bg-amber-50 text-amber-900">
              <AlertDescription>
                This browser does not support live voice transcription. You can still type or paste the journal text and save it normally.
              </AlertDescription>
            </Alert>
          ) : null}

          {errorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {statusMessage ? (
            <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
              <AlertDescription>{statusMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="voice-subject">Subject</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger id="voice-subject">
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => (
                    <SelectItem key={subject.id} value={String(subject.id)}>
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="voice-title">Entry Title</Label>
              <Input
                id="voice-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g., Trees recap after lecture"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Recording Controls</p>
                <p className="text-sm text-slate-500">Capture ideas while they are still fresh.</p>
              </div>
              <Badge className={isRecording ? "bg-red-100 text-red-700" : "bg-slate-200 text-slate-700"}>
                {isRecording ? `Recording ${formatDuration(elapsedSeconds)}` : "Idle"}
              </Badge>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                className={isRecording ? "bg-red-600 hover:bg-red-700" : "bg-gradient-to-r from-purple-600 to-blue-600"}
              >
                {isRecording ? <MicOff className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}
                {isRecording ? "Stop Recording" : "Start Voice Note"}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setTranscript("");
                  setElapsedSeconds(0);
                  setStatusMessage("");
                  setErrorMessage("");
                }}
              >
                Clear
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="voice-transcript">Transcript</Label>
            <Textarea
              id="voice-transcript"
              value={transcript}
              onChange={(event) => setTranscript(event.target.value)}
              placeholder="Your voice transcript will appear here. You can also edit it manually before saving."
              rows={10}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className="bg-gradient-to-r from-purple-600 to-blue-600"
            >
              <Save className="mr-2 h-4 w-4" />
              {saveMutation.isPending ? "Saving..." : "Save Journal"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            Recent Voice Journals
          </CardTitle>
          <CardDescription>Your latest after-class reflections linked to subjects.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {voiceEntries.length > 0 ? (
            voiceEntries.slice(0, 8).map((entry) => {
              const subject = subjects.find((item) => String(item.id) === String(entry.subject_id));
              return (
                <div key={entry.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{entry.topics_covered || "Voice reflection"}</p>
                      <p className="text-sm text-slate-500">{subject?.name || "Unknown subject"}</p>
                    </div>
                    <Badge variant="secondary" className="bg-indigo-100 text-indigo-700">
                      {entry.date || "Recent"}
                    </Badge>
                  </div>
                  <p className="mt-3 line-clamp-4 text-sm leading-6 text-slate-600">{entry.notes || "No transcript recorded."}</p>
                </div>
              );
            })
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <p className="font-semibold text-slate-900">No voice journals yet</p>
              <p className="mt-2 text-sm text-slate-500">
                Record a short voice note after class and it will appear here as a searchable transcript.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
