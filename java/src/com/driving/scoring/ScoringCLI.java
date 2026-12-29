package com.driving.scoring;

import java.io.File;

/**
 * Command-line interface & built-in unit tests for ScoringEngine.
 * Usage:
 *   java -cp out com.driving.scoring.ScoringCLI --test
 *   java -cp out com.driving.scoring.ScoringCLI --json '{"centerOffsetMeters":0.15,"headingErrorDeg":2.0,"collisions":0,"elapsedSeconds":28.5}'
 */
public class ScoringCLI {
    public static void main(String[] args) {
        File root = ScoringServer.resolveProjectRoot();
        XmlConfigReader.Defaults defaults = XmlConfigReader.loadFromProjectConfig(root);
        ScoringEngine engine = new ScoringEngine(defaults);

        if (args.length >= 1 && "--test".equals(args[0])) {
            runSelfTests(engine, defaults);
            return;
        }

        if (args.length >= 2 && "--json".equals(args[0])) {
            MissionInput input = MissionInput.fromJson(args[1], defaults);
            System.out.println(engine.evaluate(input).toJson());
            return;
        }

        System.out.println("Usage: ScoringCLI --test | --json '<jsonPayload>'");
    }

    private static void runSelfTests(ScoringEngine engine, XmlConfigReader.Defaults defaults) {
        int passed = 0;

        // Test 1: Perfect S-rank parking
        MissionInput t1 = MissionInput.fromJson(
                "{\"centerOffsetMeters\":0.05,\"headingErrorDeg\":1.0,\"collisions\":0,\"elapsedSeconds\":24.0}",
                defaults
        );
        EvaluationResult r1 = engine.evaluate(t1);
        assertCondition(r1.missionPassed && "S".equals(r1.grade) && r1.finalScore >= 1100,
                "Test 1 Perfect Park -> " + r1.toJson());
        passed++;

        // Test 2: Collision penalty deduction still passing
        MissionInput t2 = MissionInput.fromJson(
                "{\"centerOffsetMeters\":0.20,\"headingErrorDeg\":3.5,\"collisions\":2,\"elapsedSeconds\":40.0}",
                defaults
        );
        EvaluationResult r2 = engine.evaluate(t2);
        assertCondition(r2.missionPassed && r2.collisionDeduction == 240,
                "Test 2 Collision Penalty -> " + r2.toJson());
        passed++;

        // Test 3: Out of tolerance fails
        MissionInput t3 = MissionInput.fromJson(
                "{\"centerOffsetMeters\":1.20,\"headingErrorDeg\":4.0,\"collisions\":0,\"elapsedSeconds\":30.0}",
                defaults
        );
        EvaluationResult r3 = engine.evaluate(t3);
        assertCondition(!r3.missionPassed && "F".equals(r3.grade),
                "Test 3 Out of Tolerance -> " + r3.toJson());
        passed++;

        // Test 4: Timeout fails with zero score
        MissionInput t4 = MissionInput.fromJson(
                "{\"centerOffsetMeters\":0.10,\"headingErrorDeg\":1.0,\"collisions\":0,\"elapsedSeconds\":180.0,\"timedOut\":true}",
                defaults
        );
        EvaluationResult r4 = engine.evaluate(t4);
        assertCondition(!r4.missionPassed && r4.finalScore == 0,
                "Test 4 Timeout -> " + r4.toJson());
        passed++;

        System.out.println("All " + passed + " Java ScoringEngine unit tests passed.");
    }

    private static void assertCondition(boolean condition, String msg) {
        if (!condition) {
            throw new AssertionError("FAILED: " + msg);
        }
        System.out.println("[PASS] " + msg);
    }
}
