import React, { useMemo, useState } from "react";
import { entities } from "@/api";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Trophy, Award, Star, TrendingUp,
  Users, Medal, Crown, Flame, Lock, CheckCircle
} from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/AuthContext";
import { normalizeId } from "@/lib/portalData";

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

export default function Achievements() {
  const [activeTab, setActiveTab] = useState("achievements");
  const { user } = useAuth();
  const userEmail = lower(user?.email);

  const { data: achievements = [] } = useQuery({
    queryKey: ["achievements"],
    queryFn: () => entities.Achievement.list(),
    initialData: [],
  });

  const { data: userAchievements = [] } = useQuery({
    queryKey: ["user-achievements"],
    queryFn: () => entities.UserAchievement.list("-unlocked_date"),
    initialData: [],
  });

  const { data: pointsTransactions = [] } = useQuery({
    queryKey: ["points-transactions"],
    queryFn: () => entities.PointsTransaction.list("-date"),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ["study-sessions"],
    queryFn: () => entities.StudySession.list("-date"),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ["marks"],
    queryFn: () => entities.Mark.list("-date"),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments"],
    queryFn: () => entities.Assignment.list(),
    initialData: [],
  });

  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrollments"],
    queryFn: () => entities.Enrollment.list(),
    initialData: [],
  });

  const enrolledSubjectIds = useMemo(
    () =>
      new Set(
        enrollments
          .filter((enrollment) => String(enrollment.status || "").toLowerCase() !== "dropped")
          .filter((enrollment) => lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === userEmail)
          .map((enrollment) => normalizeId(enrollment.subject_id))
      ),
    [enrollments, userEmail]
  );

  const visibleUserAchievements = useMemo(
    () =>
      userAchievements.filter((achievement) => {
        const owner = lower(achievement.student_email || achievement.studentEmail || achievement.user_email || achievement.created_by);
        if (owner) {
          return owner === userEmail;
        }
        return true;
      }),
    [userAchievements, userEmail]
  );

  const visiblePointsTransactions = useMemo(
    () =>
      pointsTransactions.filter((transaction) => {
        const owner = lower(transaction.student_email || transaction.studentEmail || transaction.user_email || transaction.created_by);
        if (owner) {
          return owner === userEmail;
        }
        return enrolledSubjectIds.has(normalizeId(transaction.subject_id));
      }),
    [pointsTransactions, userEmail, enrolledSubjectIds]
  );

  const visibleStudySessions = useMemo(
    () =>
      studySessions.filter((session) => {
        const owner = lower(session.student_email || session.studentEmail || session.created_by);
        if (owner) {
          return owner === userEmail;
        }
        return enrolledSubjectIds.has(normalizeId(session.subject_id));
      }),
    [studySessions, userEmail, enrolledSubjectIds]
  );

  const visibleMarks = useMemo(
    () =>
      marks.filter((mark) => {
        if (!enrolledSubjectIds.has(normalizeId(mark.subject_id))) {
          return false;
        }
        const owner = lower(mark.student_email || mark.studentEmail || mark.created_by);
        return !owner || owner === userEmail;
      }),
    [marks, userEmail, enrolledSubjectIds]
  );

  const visibleAssignments = useMemo(
    () => assignments.filter((assignment) => enrolledSubjectIds.has(normalizeId(assignment.subject_id))),
    [assignments, enrolledSubjectIds]
  );

  const totalPoints = visiblePointsTransactions.reduce((sum, transaction) => sum + Number(transaction.points || 0), 0);

  const userStats = {
    totalStudyHours: visibleStudySessions.reduce((sum, session) => sum + Number(session.duration_minutes || 0), 0) / 60,
    studyStreak: user?.study_streak || 0,
    completedAssignments: visibleAssignments.filter((assignment) => assignment.status === "completed").length,
    perfectScores: visibleMarks.filter((mark) => Number(mark.marks_obtained || 0) === Number(mark.max_marks || 0)).length,
    totalAssessments: visibleMarks.length,
  };

  const getAchievementProgress = (achievement) => {
    let current = 0;
    const target = achievement.requirement_value;

    switch (achievement.requirement_type) {
      case "study_hours":
        current = userStats.totalStudyHours;
        break;
      case "study_streak":
        current = userStats.studyStreak;
        break;
      case "assignments":
        current = userStats.completedAssignments;
        break;
      case "perfect_score":
        current = userStats.perfectScores;
        break;
      case "marks_count":
        current = userStats.totalAssessments;
        break;
      default:
        current = 0;
    }

    const progress = target ? Math.min((current / target) * 100, 100) : 0;
    return { current, target, progress };
  };

  const isAchievementUnlocked = (achievementId) => {
    return visibleUserAchievements.some((item) => item.achievement_id === achievementId);
  };

  const getRarityColor = (rarity) => {
    switch (rarity) {
      case "common": return "bg-gray-100 text-gray-700 border-gray-300";
      case "rare": return "bg-blue-100 text-blue-700 border-blue-300";
      case "epic": return "bg-purple-100 text-purple-700 border-purple-300";
      case "legendary": return "bg-yellow-100 text-yellow-700 border-yellow-300";
      default: return "bg-gray-100 text-gray-700 border-gray-300";
    }
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case "study": return Trophy;
      case "academic": return Award;
      case "consistency": return Flame;
      case "social": return Users;
      case "milestone": return Star;
      default: return Medal;
    }
  };

  const achievementsByCategory = achievements.reduce((acc, achievement) => {
    if (!acc[achievement.category]) {
      acc[achievement.category] = [];
    }
    acc[achievement.category].push(achievement);
    return acc;
  }, {});

  const unlockedCount = visibleUserAchievements.length;
  const totalAchievements = achievements.length;
  const completionPercentage = totalAchievements > 0 ? (unlockedCount / totalAchievements * 100).toFixed(1) : 0;

  const leaderboardEntries = useMemo(() => {
    const demoEntries = [
      { name: "Aarav Mehta", points: 420, achievements: 7, streak: 14, isCurrentUser: false },
      { name: "Saanvi Reddy", points: 360, achievements: 6, streak: 11, isCurrentUser: false },
      { name: "Vihaan Patel", points: 280, achievements: 4, streak: 8, isCurrentUser: false },
      { name: "Diya Sharma", points: 180, achievements: 3, streak: 5, isCurrentUser: false },
    ];

    const currentUserEntry = {
      name: user?.full_name || user?.email?.split("@")[0] || "You",
      points: totalPoints,
      achievements: unlockedCount,
      streak: userStats.studyStreak,
      isCurrentUser: true,
    };

    return [currentUserEntry, ...demoEntries]
      .sort((left, right) => right.points - left.points)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));
  }, [user, totalPoints, unlockedCount, userStats.studyStreak]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-3xl font-bold text-blue-700">Achievements & Leaderboard</h1>
          <p className="mt-1 text-slate-600">Track your progress and compete with others.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50">
          <CardContent className="p-6 text-center">
            <Trophy className="mx-auto mb-3 h-10 w-10 text-yellow-600" />
            <p className="text-3xl font-bold text-yellow-700">{totalPoints}</p>
            <p className="text-sm text-yellow-600">Total Points</p>
          </CardContent>
        </Card>

        <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-pink-50">
          <CardContent className="p-6 text-center">
            <Award className="mx-auto mb-3 h-10 w-10 text-purple-600" />
            <p className="text-3xl font-bold text-purple-700">{unlockedCount}/{totalAchievements}</p>
            <p className="text-sm text-purple-600">Achievements</p>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50">
          <CardContent className="p-6 text-center">
            <Star className="mx-auto mb-3 h-10 w-10 text-blue-600" />
            <p className="text-3xl font-bold text-blue-700">{completionPercentage}%</p>
            <p className="text-sm text-blue-600">Completion</p>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-red-50">
          <CardContent className="p-6 text-center">
            <Flame className="mx-auto mb-3 h-10 w-10 text-orange-600" />
            <p className="text-3xl font-bold text-orange-700">{userStats.studyStreak}</p>
            <p className="text-sm text-orange-600">Day Streak</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="achievements"><Trophy className="mr-2 h-4 w-4" />Achievements</TabsTrigger>
          <TabsTrigger value="leaderboard"><Crown className="mr-2 h-4 w-4" />Leaderboard</TabsTrigger>
          <TabsTrigger value="history"><TrendingUp className="mr-2 h-4 w-4" />Points History</TabsTrigger>
        </TabsList>

        <TabsContent value="achievements" className="space-y-6">
          {Object.keys(achievementsByCategory).length === 0 ? (
            <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
              <CardContent className="py-16 text-center">
                <Trophy className="mx-auto mb-4 h-16 w-16 text-slate-400" />
                <h3 className="mb-2 text-xl font-semibold text-slate-900">No Achievements Configured Yet</h3>
                <p className="mx-auto max-w-xl text-slate-600">
                  Your points are working, but the achievement catalog is empty right now.
                </p>
              </CardContent>
            </Card>
          ) : (
            Object.entries(achievementsByCategory).map(([category, categoryAchievements]) => {
              const Icon = getCategoryIcon(category);
              const unlockedInCategory = categoryAchievements.filter((achievement) => isAchievementUnlocked(achievement.id)).length;

              return (
                <Card key={category} className="border-slate-200 bg-white/80 backdrop-blur-sm">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2 capitalize">
                        <Icon className="h-5 w-5" />
                        {category} Achievements
                      </CardTitle>
                      <Badge variant="secondary">{unlockedInCategory}/{categoryAchievements.length}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {categoryAchievements.map((achievement) => {
                        const isUnlocked = isAchievementUnlocked(achievement.id);
                        const { current, target, progress } = getAchievementProgress(achievement);

                        return (
                          <motion.div
                            key={achievement.id}
                            whileHover={{ scale: 1.02 }}
                            className={`rounded-xl border-2 p-4 transition-all ${
                              isUnlocked
                                ? "border-yellow-300 bg-gradient-to-br from-yellow-50 to-orange-50"
                                : "border-slate-200 bg-slate-50 opacity-75"
                            }`}
                          >
                            <div className="mb-3 flex items-start justify-between">
                              <div
                                className={`flex h-12 w-12 items-center justify-center rounded-full ${
                                  isUnlocked ? "bg-yellow-100" : "bg-slate-200"
                                }`}
                                style={{ backgroundColor: isUnlocked ? `${achievement.badge_color}20` : undefined }}
                              >
                                {isUnlocked ? <CheckCircle className="h-6 w-6 text-yellow-600" /> : <Lock className="h-6 w-6 text-slate-400" />}
                              </div>
                              <Badge variant="outline" className={getRarityColor(achievement.rarity)}>{achievement.rarity}</Badge>
                            </div>

                            <h4 className="mb-1 font-bold text-slate-900">{achievement.name}</h4>
                            <p className="mb-3 line-clamp-2 text-sm text-slate-600">{achievement.description}</p>

                            {!isUnlocked ? (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs text-slate-600">
                                  <span>Progress</span>
                                  <span className="font-semibold">{current}/{target}</span>
                                </div>
                                <Progress value={progress} className="h-2" />
                              </div>
                            ) : null}

                            <div className="mt-3 flex items-center justify-between border-t pt-3">
                              <div className="flex items-center gap-1 text-sm">
                                <Star className="h-4 w-4 text-yellow-600" />
                                <span className="font-semibold text-yellow-700">{achievement.points_reward} pts</span>
                              </div>
                              {isUnlocked ? (
                                <Badge className="bg-green-100 text-green-700"><CheckCircle className="mr-1 h-3 w-3" />Unlocked</Badge>
                              ) : null}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="leaderboard">
          <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Crown className="h-5 w-5 text-yellow-600" />Student Leaderboard</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {leaderboardEntries.map((entry) => (
                  <div
                    key={`${entry.name}-${entry.rank}`}
                    className={`flex items-center justify-between rounded-xl border p-4 transition-colors ${
                      entry.isCurrentUser ? "border-blue-300 bg-gradient-to-r from-blue-50 to-indigo-50" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`flex h-12 w-12 items-center justify-center rounded-full font-bold ${
                        entry.rank === 1 ? "bg-yellow-100 text-yellow-700" : entry.rank === 2 ? "bg-slate-200 text-slate-700" : entry.rank === 3 ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-600"
                      }`}>
                        {entry.rank === 1 ? <Crown className="h-5 w-5" /> : entry.rank}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900">{entry.name}</p>
                          {entry.isCurrentUser ? <Badge className="bg-blue-100 text-blue-700">You</Badge> : null}
                        </div>
                        <p className="text-sm text-slate-500">{entry.achievements} achievements - {entry.streak} day streak</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-slate-900">{entry.points}</p>
                      <p className="text-sm text-slate-500">points</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card className="border-slate-200 bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-blue-600" />Points History</CardTitle>
            </CardHeader>
            <CardContent>
              {visiblePointsTransactions.length === 0 ? (
                <div className="py-12 text-center">
                  <Star className="mx-auto mb-4 h-16 w-16 text-slate-400" />
                  <h3 className="mb-2 text-xl font-semibold text-slate-900">No Points Yet</h3>
                  <p className="text-slate-600">Start completing tasks to earn points.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visiblePointsTransactions.slice(0, 20).map((transaction) => (
                    <div key={transaction.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-4 transition-colors hover:bg-slate-100">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-full ${Number(transaction.points || 0) > 0 ? "bg-green-100" : "bg-red-100"}`}>
                          <Star className={`h-5 w-5 ${Number(transaction.points || 0) > 0 ? "text-green-600" : "text-red-600"}`} />
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{transaction.description}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(transaction.date || transaction.created_date).toLocaleDateString("en-US", {
                              month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                      <Badge className={Number(transaction.points || 0) > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}>
                        {Number(transaction.points || 0) > 0 ? "+" : ""}{transaction.points} pts
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
