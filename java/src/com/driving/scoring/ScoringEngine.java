package com.driving.scoring;

import java.util.List;

/**
 * Core Java scoring and performance evaluation module for
 * Realistic Mini Driving Simulator.
 *
 * Responsibilities:
 * 1. Compute parking positional and angular accuracy.
 * 2. Evaluate collision penalties and tolerance violations.
 * 3. Calculate time bonus and final score.
 * 4. Determine mission pass/fail status and performance grade.
 */
public class ScoringEngine {
    private final XmlConfigReader.Defaults defaults;

    public ScoringEngine(XmlConfigReader.Defaults defaults) {
        this.defaults = defaults;
    }

    public EvaluationResult evaluate(MissionInput input) {
        double maxOffset = Math.max(0.01, input.maxCenterOffsetMeters);
        double maxAngle = Math.max(0.1, input.maxHeadingErrorDeg);

        // Clamp negative telemetry safely
        double offset = Math.max(0.0, input.centerOffsetMeters);
        double angleErr = Math.max(0.0, input.headingErrorDeg);
        int collisions = Math.max(0, input.collisions);
        double elapsed = Math.max(0.0, input.elapsedSeconds);

        // 1. Accuracy calculation (weighted center offset + heading alignment)
        double posRatio = Math.max(0.0, 1.0 - (offset / maxOffset));
        double angRatio = Math.max(0.0, 1.0 - (angleErr / maxAngle));
        double accuracyRatio = (posRatio * input.positionWeight) + (angRatio * input.angleWeight);
        accuracyRatio = Math.max(0.0, Math.min(1.0, accuracyRatio));
        double accuracyPercent = Math.round(accuracyRatio * 1000.0) / 10.0;

        // 2. Base score earned from parking precision
        int baseEarned = (int) Math.round(input.baseScore * accuracyRatio);

        // 3. Time bonus relative to parTimeSeconds
        int timeBonus = 0;
        double par = Math.max(1.0, input.parTimeSeconds);
        if (!input.timedOut && elapsed <= par) {
            timeBonus = (int) Math.round(input.timeBonusMax * (1.0 - (elapsed / par) * 0.5));
        } else if (!input.timedOut) {
            double overtime = elapsed - par;
            timeBonus = (int) Math.max(0, Math.round(input.timeBonusMax * 0.5 - overtime * 3.0));
        }

        // 4. Collision deduction
        int collisionDeduction = collisions * input.collisionPenalty;

        // 5. Final score
        int finalScore = input.timedOut
                ? 0
                : Math.max(0, baseEarned + timeBonus - collisionDeduction);

        // 6. Mission pass/fail evaluation
        boolean withinTolerance = !input.timedOut
                && offset <= maxOffset
                && angleErr <= maxAngle
                && collisions <= input.maxAllowedCollisions;

        boolean missionPassed = withinTolerance && finalScore >= input.minPassScore;

        String grade = "F";
        String gradeLabel = "Needs Practice";
        if (missionPassed) {
            List<XmlConfigReader.GradeRule> grades = defaults.grades;
            for (XmlConfigReader.GradeRule g : grades) {
                if (finalScore >= g.minScore) {
                    grade = g.letter;
                    gradeLabel = g.label;
                    break;
                }
            }
        }

        String failureReason = "";
        if (!missionPassed) {
            if (input.timedOut) {
                failureReason = "Mission timer expired before parking.";
            } else if (collisions > input.maxAllowedCollisions) {
                failureReason = "Exceeded maximum allowed collisions.";
            } else if (!withinTolerance) {
                failureReason = "Vehicle was outside bay alignment tolerances.";
            } else {
                failureReason = "Score fell below minimum passing threshold.";
            }
        }

        return new EvaluationResult(
                accuracyPercent,
                baseEarned,
                timeBonus,
                collisionDeduction,
                finalScore,
                missionPassed,
                grade,
                gradeLabel,
                failureReason
        );
    }
}
