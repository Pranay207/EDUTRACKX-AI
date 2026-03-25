import React, { useState, useEffect, useMemo } from "react";
import { entities, auth, appLogs } from "@/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  Trophy, Award, Star, Target, TrendingUp, 
  Users, Medal, Crown, Flame, Lock, CheckCircle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Achievements() {
  const [activeTab, setActiveTab] = useState("achievements");
  const [user, setUser] = useState(null);

  const queryClient = useQueryClient();

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const userData = await auth.me();
      setUser(userData);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const { data: achievements = [] } = useQuery({
    queryKey: ['achievements'],
    queryFn: () => entities.Achievement.list(),
    initialData: [],
  });

  const { data: userAchievements = [] } = useQuery({
    queryKey: ['user-achievements'],
    queryFn: () => entities.UserAchievement.list('-unlocked_date'),
    initialData: [],
  });

  const { data: pointsTransactions = [] } = useQuery({
    queryKey: ['points-transactions'],
    queryFn: () => entities.PointsTransaction.list('-date'),
    initialData: [],
  });

  const { data: studySessions = [] } = useQuery({
    queryKey: ['study-sessions'],
    queryFn: () => entities.StudySession.list('-date'),
    initialData: [],
  });

  const { data: marks = [] } = useQuery({
    queryKey: ['marks'],
    queryFn: () => entities.Mark.list('-date'),
    initialData: [],
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments'],
    queryFn: () => entities.Assignment.list(),
    initialData: [],
  });

  // Calculate total points
  const totalPoints = pointsTransactions.reduce((sum, t) => sum + t.points, 0);

  // Calculate user stats for achievements
  const userStats = {
    totalStudyHours: studySessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0) / 60,
    studyStreak: user?.study_streak || 0,
    completedAssignments: assignments.filter(a => a.status === "completed").length,
    perfectScores: marks.filter(m => m.marks_obtained === m.max_marks).length,
    totalAssessments: marks.length
  };

  // Check achievement progress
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

    const progress = Math.min((current / target) * 100, 100);
    return { current, target, progress };
  };

  // Check if achievement is unlocked
  const isAchievementUnlocked = (achievementId) => {
    return userAchievements.some(ua => ua.achievement_id === achievementId);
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

  // Group achievements by category
  const achievementsByCategory = achievements.reduce((acc, achievement) => {
    if (!acc[achievement.category]) {
      acc[achievement.category] = [];
    }
    acc[achievement.category].push(achievement);
    return acc;
  }, {});

  const unlockedCount = userAchievements.length;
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
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-yellow-600 to-orange-600 bg-clip-text text-transparent">
            Achievements & Leaderboard
          </h1>
          <p className="text-gray-600 mt-1">Track your progress and compete with others</p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-200">
          <CardContent className="p-6 text-center">
            <Trophy className="w-10 h-10 mx-auto mb-3 text-yellow-600" />
            <p className="text-3xl font-bold text-yellow-700">{totalPoints}</p>
            <p className="text-sm text-yellow-600">Total Points</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
          <CardContent className="p-6 text-center">
            <Award className="w-10 h-10 mx-auto mb-3 text-purple-600" />
            <p className="text-3xl font-bold text-purple-700">{unlockedCount}/{totalAchievements}</p>
            <p className="text-sm text-purple-600">Achievements</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-200">
          <CardContent className="p-6 text-center">
            <Star className="w-10 h-10 mx-auto mb-3 text-blue-600" />
            <p className="text-3xl font-bold text-blue-700">{completionPercentage}%</p>
            <p className="text-sm text-blue-600">Completion</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-orange-50 to-red-50 border-orange-200">
          <CardContent className="p-6 text-center">
            <Flame className="w-10 h-10 mx-auto mb-3 text-orange-600" />
            <p className="text-3xl font-bold text-orange-700">{userStats.studyStreak}</p>
            <p className="text-sm text-orange-600">Day Streak</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="achievements">
            <Trophy className="w-4 h-4 mr-2" />
            Achievements
          </TabsTrigger>
          <TabsTrigger value="leaderboard">
            <Crown className="w-4 h-4 mr-2" />
            Leaderboard
          </TabsTrigger>
          <TabsTrigger value="history">
            <TrendingUp className="w-4 h-4 mr-2" />
            Points History
          </TabsTrigger>
        </TabsList>

        {/* Achievements Tab */}
        <TabsContent value="achievements" className="space-y-6">
          {Object.keys(achievementsByCategory).length === 0 ? (
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="py-16 text-center">
                <Trophy className="mx-auto mb-4 h-16 w-16 text-slate-400" />
                <h3 className="mb-2 text-xl font-semibold text-slate-900">No Achievements Configured Yet</h3>
                <p className="mx-auto max-w-xl text-slate-600">
                  Your points are working, but the achievement catalog is empty right now. Add `Achievement` rows in
                  Supabase to unlock badges, progress tracking, and milestone rewards here.
                </p>
              </CardContent>
            </Card>
          ) : (
            Object.entries(achievementsByCategory).map(([category, categoryAchievements]) => {
              const Icon = getCategoryIcon(category);
              const unlockedInCategory = categoryAchievements.filter(a => isAchievementUnlocked(a.id)).length;

              return (
                <Card key={category} className="bg-white/80 backdrop-blur-sm border-slate-200">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2 capitalize">
                        <Icon className="w-5 h-5" />
                        {category} Achievements
                      </CardTitle>
                      <Badge variant="secondary">
                        {unlockedInCategory}/{categoryAchievements.length}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {categoryAchievements.map(achievement => {
                        const isUnlocked = isAchievementUnlocked(achievement.id);
                        const { current, target, progress } = getAchievementProgress(achievement);

                        return (
                          <motion.div
                            key={achievement.id}
                            whileHover={{ scale: 1.02 }}
                            className={`p-4 rounded-xl border-2 transition-all ${
                              isUnlocked 
                                ? 'bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-300' 
                                : 'bg-slate-50 border-slate-200 opacity-75'
                            }`}
                          >
                            <div className="flex items-start justify-between mb-3">
                              <div 
                                className={`w-12 h-12 rounded-full flex items-center justify-center ${
                                  isUnlocked ? 'bg-yellow-100' : 'bg-slate-200'
                                }`}
                                style={{ backgroundColor: isUnlocked ? achievement.badge_color + '20' : undefined }}
                              >
                                {isUnlocked ? (
                                  <CheckCircle className="w-6 h-6 text-yellow-600" />
                                ) : (
                                  <Lock className="w-6 h-6 text-slate-400" />
                                )}
                              </div>
                              <Badge variant="outline" className={getRarityColor(achievement.rarity)}>
                                {achievement.rarity}
                              </Badge>
                            </div>

                            <h4 className="font-bold text-slate-900 mb-1">{achievement.name}</h4>
                            <p className="text-sm text-slate-600 mb-3 line-clamp-2">
                              {achievement.description}
                            </p>

                            {!isUnlocked && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs text-slate-600">
                                  <span>Progress</span>
                                  <span className="font-semibold">{current}/{target}</span>
                                </div>
                                <Progress value={progress} className="h-2" />
                              </div>
                            )}

                            <div className="flex items-center justify-between mt-3 pt-3 border-t">
                              <div className="flex items-center gap-1 text-sm">
                                <Star className="w-4 h-4 text-yellow-600" />
                                <span className="font-semibold text-yellow-700">
                                  {achievement.points_reward} pts
                                </span>
                              </div>
                              {isUnlocked && (
                                <Badge className="bg-green-100 text-green-700">
                                  <CheckCircle className="w-3 h-3 mr-1" />
                                  Unlocked
                                </Badge>
                              )}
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

        {/* Leaderboard Tab */}
        <TabsContent value="leaderboard">
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-yellow-600" />
                Student Leaderboard
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {leaderboardEntries.map((entry) => (
                  <div
                    key={`${entry.name}-${entry.rank}`}
                    className={`flex items-center justify-between rounded-xl border p-4 transition-colors ${
                      entry.isCurrentUser
                        ? "border-blue-300 bg-gradient-to-r from-blue-50 to-indigo-50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-full font-bold ${
                          entry.rank === 1
                            ? "bg-yellow-100 text-yellow-700"
                            : entry.rank === 2
                              ? "bg-slate-200 text-slate-700"
                              : entry.rank === 3
                                ? "bg-orange-100 text-orange-700"
                                : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {entry.rank === 1 ? <Crown className="h-5 w-5" /> : entry.rank}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900">{entry.name}</p>
                          {entry.isCurrentUser ? (
                            <Badge className="bg-blue-100 text-blue-700">You</Badge>
                          ) : null}
                        </div>
                        <p className="text-sm text-slate-500">
                          {entry.achievements} achievements • {entry.streak} day streak
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-slate-900">{entry.points}</p>
                      <p className="text-sm text-slate-500">points</p>
                    </div>
                  </div>
                ))}
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
                  Leaderboard includes your live points and realistic comparison entries so the page stays active while more student accounts are added.
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Points History Tab */}
        <TabsContent value="history">
          <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-600" />
                Points History
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pointsTransactions.length === 0 ? (
                <div className="text-center py-12">
                  <Star className="w-16 h-16 mx-auto mb-4 text-slate-400" />
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">
                    No Points Yet
                  </h3>
                  <p className="text-slate-600">
                    Start completing tasks to earn points!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pointsTransactions.slice(0, 20).map((transaction, idx) => (
                    <div 
                      key={transaction.id}
                      className="flex items-center justify-between p-4 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          transaction.points > 0 ? 'bg-green-100' : 'bg-red-100'
                        }`}>
                          <Star className={`w-5 h-5 ${
                            transaction.points > 0 ? 'text-green-600' : 'text-red-600'
                          }`} />
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{transaction.description}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(transaction.date || transaction.created_date).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                      </div>
                      <Badge className={transaction.points > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>
                        {transaction.points > 0 ? '+' : ''}{transaction.points} pts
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
