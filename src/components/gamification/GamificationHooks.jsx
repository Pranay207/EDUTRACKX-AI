import { entities, auth, appLogs } from "@/api";

// Award points for various actions
export const awardPoints = async (actionType, points, description, referenceId = null) => {
  try {
    await entities.PointsTransaction.create({
      points,
      action_type: actionType,
      description,
      reference_id: referenceId,
      date: new Date().toISOString()
    });
    return true;
  } catch (error) {
    console.error("Error awarding points:", error);
    return false;
  }
};

// Check and unlock achievements
export const checkAchievements = async (userStats) => {
  try {
    const achievements = await entities.Achievement.list();
    const userAchievements = await entities.UserAchievement.list();
    
    const unlockedIds = new Set(userAchievements.map(ua => ua.achievement_id));
    const newlyUnlocked = [];

    for (const achievement of achievements) {
      if (unlockedIds.has(achievement.id)) continue;

      let shouldUnlock = false;
      let current = 0;

      switch (achievement.requirement_type) {
        case "study_hours":
          current = userStats.totalStudyHours || 0;
          shouldUnlock = current >= achievement.requirement_value;
          break;
        case "study_streak":
          current = userStats.studyStreak || 0;
          shouldUnlock = current >= achievement.requirement_value;
          break;
        case "assignments":
          current = userStats.completedAssignments || 0;
          shouldUnlock = current >= achievement.requirement_value;
          break;
        case "perfect_score":
          current = userStats.perfectScores || 0;
          shouldUnlock = current >= achievement.requirement_value;
          break;
        case "marks_count":
          current = userStats.totalAssessments || 0;
          shouldUnlock = current >= achievement.requirement_value;
          break;
        case "gpa":
          current = userStats.gpa || 0;
          shouldUnlock = current >= achievement.requirement_value;
          break;
      }

      if (shouldUnlock) {
        await entities.UserAchievement.create({
          achievement_id: achievement.id,
          unlocked_date: new Date().toISOString(),
          progress: 100,
          is_viewed: false
        });

        await awardPoints(
          "achievement_unlocked",
          achievement.points_reward,
          `Unlocked: ${achievement.name}`,
          achievement.id
        );

        newlyUnlocked.push(achievement);
      }
    }

    return newlyUnlocked;
  } catch (error) {
    console.error("Error checking achievements:", error);
    return [];
  }
};

export default { awardPoints, checkAchievements };
