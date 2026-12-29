package com.driving.scoring;

import java.util.Locale;

/**
 * Immutable scoring evaluation output returned by ScoringEngine.
 */
public class EvaluationResult {
    public final double accuracyPercent;
    public final int baseEarned;
    public final int timeBonus;
    public final int collisionDeduction;
    public final int finalScore;
    public final boolean missionPassed;
    public final String grade;
    public final String gradeLabel;
    public final String failureReason;

    public EvaluationResult(
            double accuracyPercent,
            int baseEarned,
            int timeBonus,
            int collisionDeduction,
            int finalScore,
            boolean missionPassed,
            String grade,
            String gradeLabel,
            String failureReason) {
        this.accuracyPercent = accuracyPercent;
        this.baseEarned = baseEarned;
        this.timeBonus = timeBonus;
        this.collisionDeduction = collisionDeduction;
        this.finalScore = finalScore;
        this.missionPassed = missionPassed;
        this.grade = grade;
        this.gradeLabel = gradeLabel;
        this.failureReason = failureReason == null ? "" : failureReason;
    }

    public String toJson() {
        return String.format(
                Locale.US,
                "{\"accuracyPercent\":%.1f,\"baseEarned\":%d,\"timeBonus\":%d,"
                        + "\"collisionDeduction\":%d,\"finalScore\":%d,\"missionPassed\":%b,"
                        + "\"grade\":\"%s\",\"gradeLabel\":\"%s\",\"failureReason\":\"%s\"}",
                accuracyPercent,
                baseEarned,
                timeBonus,
                collisionDeduction,
                finalScore,
                missionPassed,
                escapeJson(grade),
                escapeJson(gradeLabel),
                escapeJson(failureReason)
        );
    }

    private static String escapeJson(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
