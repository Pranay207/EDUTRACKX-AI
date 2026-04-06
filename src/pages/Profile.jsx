import React, { useEffect, useMemo, useState } from "react";
import { auth } from "@/api";
import { useAuth } from "@/lib/AuthContext";
import { buildParentChildSnapshot, filterTeacherSubjects, normalizeRole, useAcademicEntities } from "@/lib/portalData";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Award,
  BookOpen,
  Briefcase,
  Clock3,
  Edit,
  Flame,
  GraduationCap,
  Mail,
  Save,
  ShieldCheck,
  Target,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";

function getRoleLabel(role) {
  if (role === "admin") return "Administrator";
  if (role === "teacher") return "Teacher";
  if (role === "parent") return "Parent";
  return "Student";
}

function getRoleAccent(role) {
  if (role === "teacher") return "from-indigo-600 to-purple-600";
  if (role === "parent") return "from-emerald-600 to-teal-600";
  if (role === "admin") return "from-violet-600 to-fuchsia-600";
  return "from-blue-600 to-indigo-600";
}

function getInitialFormData(userData = {}, role = "student") {
  const base = {
    phone_number: userData.phone_number || "",
    bio: userData.bio || "",
  };

  if (role === "teacher") {
    return {
      ...base,
      department: userData.department || "",
      designation: userData.designation || "",
      office_hours: userData.office_hours || "",
      expertise: userData.expertise || "",
    };
  }

  if (role === "parent") {
    return {
      ...base,
      child_email: userData.child_email || "",
      child_name: userData.child_name || "",
      child_roll_number: userData.child_roll_number || "",
      relationship: userData.relationship || "",
    };
  }

  if (role === "admin") {
    return {
      ...base,
      admin_title: userData.admin_title || "",
      organization_name: userData.organization_name || "",
    };
  }

  return {
    ...base,
    student_id: userData.student_id || "",
    class_name: userData.class_name || "",
    section_name: userData.section_name || "",
    roll_number: userData.roll_number || "",
    parent_email: userData.parent_email || "",
    major: userData.major || "",
    year: userData.year || "",
    target_gpa: userData.target_gpa || "",
  };
}

export default function Profile() {
  const { user: authUser } = useAuth();
  const academic = useAcademicEntities();
  const [user, setUser] = useState(null);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    loadUser();
  }, [authUser]);

  const loadUser = async () => {
    try {
      setLoading(true);
      const userData = authUser ?? await auth.me();
      if (!userData) {
        throw new Error("No authenticated user found.");
      }
      const normalized = normalizeRole(userData.role);
      setUser(userData);
      setFormData(getInitialFormData(userData, normalized));
    } catch (_error) {
      setMessage({ type: "error", text: "Unable to load your profile right now." });
    } finally {
      setLoading(false);
    }
  };

  const role = normalizeRole(user?.role);

  const teacherSubjects = useMemo(
    () => (role === "teacher" ? filterTeacherSubjects(academic.subjects, user) : []),
    [academic.subjects, role, user]
  );

  const teacherSubjectIds = useMemo(
    () => new Set(teacherSubjects.map((subject) => String(subject.id))),
    [teacherSubjects]
  );

  const teacherAssignments = useMemo(
    () =>
      academic.assignments.filter((assignment) =>
        teacherSubjectIds.has(String(assignment.subject_id))
      ),
    [academic.assignments, teacherSubjectIds]
  );

  const teacherSubmissions = useMemo(
    () =>
      academic.assignmentSubmissions.filter((submission) =>
        teacherSubjectIds.has(String(submission.subject_id))
      ),
    [academic.assignmentSubmissions, teacherSubjectIds]
  );

  const teacherReviewedCount = useMemo(
    () =>
      teacherSubmissions.filter(
        (submission) => String(submission.review_status || "").toLowerCase() === "reviewed"
      ).length,
    [teacherSubmissions]
  );

  const parentSnapshot = useMemo(
    () =>
      role === "parent"
        ? buildParentChildSnapshot({
            user,
            subjects: academic.subjects,
            enrollments: academic.enrollments,
            marks: academic.marks,
            attendance: academic.attendance,
            assignments: academic.assignments,
            studySessions: academic.studySessions,
            interventions: academic.interventions,
            terms: academic.terms,
          })
        : null,
    [
      academic.assignments,
      academic.attendance,
      academic.enrollments,
      academic.interventions,
      academic.marks,
      academic.studySessions,
      academic.subjects,
      academic.terms,
      role,
      user,
    ]
  );

  const handleCancel = () => {
    setEditing(false);
    setFormData(getInitialFormData(user, role));
  };

  const handleSave = async () => {
    setLoading(true);
    setMessage(null);

    try {
      const payload = { ...formData };
      if (role === "student") {
        payload.target_gpa = parseFloat(formData.target_gpa) || 0;
      }

      await auth.updateMe(payload);
      await loadUser();
      setEditing(false);
      setMessage({ type: "success", text: "Profile updated successfully." });
    } catch (error) {
      setMessage({ type: "error", text: error?.message || "Unable to save profile changes." });
    } finally {
      setLoading(false);
    }
  };

  const renderStats = () => {
    if (role === "teacher") {
      return (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-indigo-200 bg-gradient-to-br from-indigo-50 to-purple-50">
            <CardContent className="p-6 text-center">
              <BookOpen className="mx-auto mb-3 h-12 w-12 text-indigo-600" />
              <p className="text-3xl font-bold text-indigo-700">{teacherSubjects.length}</p>
              <p className="text-sm text-indigo-600">Assigned Subjects</p>
            </CardContent>
          </Card>
          <Card className="border-sky-200 bg-gradient-to-br from-sky-50 to-cyan-50">
            <CardContent className="p-6 text-center">
              <Briefcase className="mx-auto mb-3 h-12 w-12 text-sky-600" />
              <p className="text-3xl font-bold text-sky-700">{teacherAssignments.length}</p>
              <p className="text-sm text-sky-600">Assignments Created</p>
            </CardContent>
          </Card>
          <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50">
            <CardContent className="p-6 text-center">
              <Award className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
              <p className="text-3xl font-bold text-emerald-700">{teacherReviewedCount}</p>
              <p className="text-sm text-emerald-600">Reviewed Submissions</p>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (role === "parent") {
      return (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50">
            <CardContent className="p-6 text-center">
              <Users className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
              <p className="text-xl font-bold text-emerald-700">
                {parentSnapshot?.linked ? parentSnapshot.childName : "Not linked"}
              </p>
              <p className="text-sm text-emerald-600">Linked Child</p>
            </CardContent>
          </Card>
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50">
            <CardContent className="p-6 text-center">
              <GraduationCap className="mx-auto mb-3 h-12 w-12 text-blue-600" />
              <p className="text-3xl font-bold text-blue-700">{parentSnapshot?.childSubjects.length || 0}</p>
              <p className="text-sm text-blue-600">Child Subjects</p>
            </CardContent>
          </Card>
          <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50">
            <CardContent className="p-6 text-center">
              <ShieldCheck className="mx-auto mb-3 h-12 w-12 text-orange-600" />
              <p className="text-3xl font-bold text-orange-700">{parentSnapshot?.childAlerts.length || 0}</p>
              <p className="text-sm text-orange-600">Active Alerts</p>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (role === "admin") {
      return (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50">
            <CardContent className="p-6 text-center">
              <ShieldCheck className="mx-auto mb-3 h-12 w-12 text-violet-600" />
              <p className="text-3xl font-bold text-violet-700">{academic.subjects.length}</p>
              <p className="text-sm text-violet-600">Managed Subjects</p>
            </CardContent>
          </Card>
          <Card className="border-sky-200 bg-gradient-to-br from-sky-50 to-cyan-50">
            <CardContent className="p-6 text-center">
              <Users className="mx-auto mb-3 h-12 w-12 text-sky-600" />
              <p className="text-3xl font-bold text-sky-700">{academic.enrollments.length}</p>
              <p className="text-sm text-sky-600">Enrollments Tracked</p>
            </CardContent>
          </Card>
          <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50">
            <CardContent className="p-6 text-center">
              <BookOpen className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
              <p className="text-3xl font-bold text-emerald-700">{academic.assignments.length}</p>
              <p className="text-sm text-emerald-600">Assignments in System</p>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50">
          <CardContent className="p-6 text-center">
            <Flame className="mx-auto mb-3 h-12 w-12 text-orange-600" />
            <p className="text-3xl font-bold text-orange-700">{user?.study_streak || 0}</p>
            <p className="text-sm text-orange-600">Day Study Streak</p>
          </CardContent>
        </Card>
        <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-blue-50">
          <CardContent className="p-6 text-center">
            <Trophy className="mx-auto mb-3 h-12 w-12 text-purple-600" />
            <p className="text-3xl font-bold text-purple-700">{Math.floor(user?.total_study_hours || 0)}</p>
            <p className="text-sm text-purple-600">Total Study Hours</p>
          </CardContent>
        </Card>
        <Card className="border-green-200 bg-gradient-to-br from-green-50 to-emerald-50">
          <CardContent className="p-6 text-center">
            <Target className="mx-auto mb-3 h-12 w-12 text-green-600" />
            <p className="text-3xl font-bold text-green-700">{user?.target_gpa || "N/A"}</p>
            <p className="text-sm text-green-600">Target CGPA</p>
          </CardContent>
        </Card>
      </div>
    );
  };

  if (loading && !user) return <div className="py-12 text-center">Loading...</div>;
  if (!user) return <div className="py-12 text-center text-slate-600">Profile unavailable.</div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="text-center">
        <Avatar className={`mx-auto mb-4 h-24 w-24 bg-gradient-to-br ${getRoleAccent(role)}`}>
          <AvatarFallback className={`bg-gradient-to-br ${getRoleAccent(role)} text-3xl font-bold text-white`}>
            {user.full_name?.charAt(0) || "U"}
          </AvatarFallback>
        </Avatar>
        <h1 className="text-3xl font-bold text-slate-900">{user.full_name}</h1>
        <p className="mt-1 text-slate-600">{user.email}</p>
        <Badge variant="secondary" className="mt-2 bg-slate-100 text-slate-700">
          {getRoleLabel(role)}
        </Badge>
      </div>

      {message ? (
        <Alert variant={message.type === "error" ? "destructive" : "default"}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      ) : null}

      {renderStats()}

      <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
        <CardHeader className="border-b">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              {getRoleLabel(role)} Profile
            </CardTitle>
            {!editing ? (
              <Button onClick={() => setEditing(true)} size="sm" variant="outline">
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button onClick={handleCancel} size="sm" variant="outline">
                  <X className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  size="sm"
                  disabled={loading}
                  className={`bg-gradient-to-r ${getRoleAccent(role)}`}
                >
                  <Save className="mr-2 h-4 w-4" />
                  {loading ? "Saving..." : "Save"}
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="full_name">Full Name</Label>
              <Input id="full_name" value={user.full_name} disabled className="bg-slate-50" />
              <p className="text-xs text-slate-500">Name is managed through your account.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-400" />
                <Input id="email" value={user.email} disabled className="bg-slate-50" />
              </div>
              <p className="text-xs text-slate-500">Email cannot be changed here.</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone_number">Phone Number</Label>
              <Input
                id="phone_number"
                value={formData.phone_number || ""}
                onChange={(event) => setFormData({ ...formData, phone_number: event.target.value })}
                placeholder="Optional contact number"
                disabled={!editing}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bio">{role === "teacher" ? "Professional Summary" : role === "parent" ? "About Your Family" : "Bio"}</Label>
              <Textarea
                id="bio"
                value={formData.bio || ""}
                onChange={(event) => setFormData({ ...formData, bio: event.target.value })}
                placeholder={role === "teacher" ? "Brief teaching profile" : role === "parent" ? "Optional parent note" : "Tell us a little about yourself"}
                disabled={!editing}
                className="min-h-[100px]"
              />
            </div>
          </div>

          {role === "teacher" ? (
            <>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="designation">Designation</Label>
                  <Input
                    id="designation"
                    value={formData.designation || ""}
                    onChange={(event) => setFormData({ ...formData, designation: event.target.value })}
                    placeholder="e.g., Assistant Professor"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    value={formData.department || ""}
                    onChange={(event) => setFormData({ ...formData, department: event.target.value })}
                    placeholder="e.g., Computer Science"
                    disabled={!editing}
                  />
                </div>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="office_hours">Office Hours</Label>
                  <Input
                    id="office_hours"
                    value={formData.office_hours || ""}
                    onChange={(event) => setFormData({ ...formData, office_hours: event.target.value })}
                    placeholder="e.g., Mon-Fri, 2:00 PM - 4:00 PM"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="expertise">Subject Expertise</Label>
                  <Input
                    id="expertise"
                    value={formData.expertise || ""}
                    onChange={(event) => setFormData({ ...formData, expertise: event.target.value })}
                    placeholder="e.g., Web Development, Databases"
                    disabled={!editing}
                  />
                </div>
              </div>

              <Card className="border-indigo-100 bg-gradient-to-br from-indigo-50 to-purple-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-indigo-900">
                    <Clock3 className="h-5 w-5 text-indigo-600" />
                    Teaching Snapshot
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-slate-700">
                    This account is currently linked to <span className="font-semibold">{teacherSubjects.length}</span> subject(s).
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {teacherSubjects.map((subject) => (
                      <Badge key={subject.id} className="bg-white text-indigo-700">
                        {subject.name}
                      </Badge>
                    ))}
                    {teacherSubjects.length === 0 ? <p className="text-sm text-slate-500">No teacher-owned subjects linked yet.</p> : null}
                  </div>
                </CardContent>
              </Card>
            </>
          ) : null}

          {role === "parent" ? (
            <>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="relationship">Relationship</Label>
                  <Input
                    id="relationship"
                    value={formData.relationship || ""}
                    onChange={(event) => setFormData({ ...formData, relationship: event.target.value })}
                    placeholder="e.g., Mother, Father, Guardian"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="child_email">Child Email</Label>
                  <Input
                    id="child_email"
                    type="email"
                    value={formData.child_email || ""}
                    onChange={(event) => setFormData({ ...formData, child_email: event.target.value })}
                    placeholder="student@example.com"
                    disabled={!editing}
                  />
                </div>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="child_name">Child Name</Label>
                  <Input
                    id="child_name"
                    value={formData.child_name || ""}
                    onChange={(event) => setFormData({ ...formData, child_name: event.target.value })}
                    placeholder="Student full name"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="child_roll_number">Child Roll Number</Label>
                  <Input
                    id="child_roll_number"
                    value={formData.child_roll_number || ""}
                    onChange={(event) => setFormData({ ...formData, child_roll_number: event.target.value })}
                    placeholder="e.g., 2024001"
                    disabled={!editing}
                  />
                </div>
              </div>

              <Card className="border-emerald-100 bg-gradient-to-br from-emerald-50 to-teal-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-emerald-900">
                    <Users className="h-5 w-5 text-emerald-600" />
                    Child Link Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-slate-700">
                  <p>Linked child email: <span className="font-semibold">{parentSnapshot?.childEmail || "Not set"}</span></p>
                  <p>Linked subjects: <span className="font-semibold">{parentSnapshot?.childSubjects.length || 0}</span></p>
                  <p>Current class/term: <span className="font-semibold">{parentSnapshot?.childClassLabel || "Not available"}</span></p>
                </CardContent>
              </Card>
            </>
          ) : null}

          {role === "admin" ? (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="admin_title">Admin Title</Label>
                <Input
                  id="admin_title"
                  value={formData.admin_title || ""}
                  onChange={(event) => setFormData({ ...formData, admin_title: event.target.value })}
                  placeholder="e.g., Academic Coordinator"
                  disabled={!editing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="organization_name">Organization Name</Label>
                <Input
                  id="organization_name"
                  value={formData.organization_name || ""}
                  onChange={(event) => setFormData({ ...formData, organization_name: event.target.value })}
                  placeholder="e.g., EduTrackX Institute"
                  disabled={!editing}
                />
              </div>
            </div>
          ) : null}

          {role === "student" ? (
            <>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="student_id">Student ID</Label>
                  <Input
                    id="student_id"
                    value={formData.student_id || ""}
                    onChange={(event) => setFormData({ ...formData, student_id: event.target.value })}
                    placeholder="e.g., 2024001"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="roll_number">Roll Number</Label>
                  <Input
                    id="roll_number"
                    value={formData.roll_number || ""}
                    onChange={(event) => setFormData({ ...formData, roll_number: event.target.value })}
                    placeholder="e.g., 10A-23"
                    disabled={!editing}
                  />
                </div>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="class_name">Class Name</Label>
                  <Input
                    id="class_name"
                    value={formData.class_name || ""}
                    onChange={(event) => setFormData({ ...formData, class_name: event.target.value })}
                    placeholder="e.g., Grade 10A"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="section_name">Section</Label>
                  <Input
                    id="section_name"
                    value={formData.section_name || ""}
                    onChange={(event) => setFormData({ ...formData, section_name: event.target.value })}
                    placeholder="e.g., A"
                    disabled={!editing}
                  />
                </div>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="parent_email">Parent Email</Label>
                  <Input
                    id="parent_email"
                    type="email"
                    value={formData.parent_email || ""}
                    onChange={(event) => setFormData({ ...formData, parent_email: event.target.value })}
                    placeholder="e.g., parent@example.com"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="year">Academic Year</Label>
                  <Input
                    id="year"
                    value={formData.year || ""}
                    onChange={(event) => setFormData({ ...formData, year: event.target.value })}
                    placeholder="e.g., Year 2"
                    disabled={!editing}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="major">Major / Degree Program</Label>
                  <Input
                    id="major"
                    value={formData.major || ""}
                    onChange={(event) => setFormData({ ...formData, major: event.target.value })}
                    placeholder="e.g., Computer Science"
                    disabled={!editing}
                  />
                </div>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="target_gpa">Target CGPA (out of 10)</Label>
                  <Input
                    id="target_gpa"
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={formData.target_gpa || ""}
                    onChange={(event) => setFormData({ ...formData, target_gpa: event.target.value })}
                    placeholder="e.g., 9.0"
                    disabled={!editing}
                  />
                </div>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      {role === "student" ? (
        <Card className="border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-yellow-600" />
              Achievement Highlights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg bg-white/50 p-4 text-center">
                <Trophy className="mx-auto mb-2 h-8 w-8 text-yellow-600" />
                <p className="font-semibold text-yellow-900">First Steps</p>
                <p className="text-sm text-yellow-700">Complete first study session</p>
              </div>
              <div className="rounded-lg bg-white/50 p-4 text-center">
                <Flame className="mx-auto mb-2 h-8 w-8 text-orange-600" />
                <p className="font-semibold text-orange-900">On Fire!</p>
                <p className="text-sm text-orange-700">7-day study streak</p>
              </div>
              <div className="rounded-lg bg-white/50 p-4 text-center opacity-50">
                <Award className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                <p className="font-semibold text-slate-700">High Achiever</p>
                <p className="text-sm text-slate-600">Maintain strong academic performance</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
