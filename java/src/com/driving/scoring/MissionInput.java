package com.driving.scoring;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Holds vehicle parking telemetry and scoring thresholds sent by the
 * JavaScript driving simulator or CLI caller.
 */
public class MissionInput {
    public double centerOffsetMeters = 0.0;
    public double headingErrorDeg = 0.0;
    public int collisions = 0;
    public double elapsedSeconds = 0.0;
    public boolean timedOut = false;

    public double maxCenterOffsetMeters = 0.75;
    public double maxHeadingErrorDeg = 15.0;
    public int baseScore = 1000;
    public double positionWeight = 0.60;
    public double angleWeight = 0.40;
    public int timeBonusMax = 250;
    public double parTimeSeconds = 45.0;
    public int collisionPenalty = 120;
    public int maxAllowedCollisions = 5;
    public int minPassScore = 500;

    private static final Pattern KV_PATTERN =
            Pattern.compile("\"([A-Za-z0-9_]+)\"\\s*:\\s*(true|false|-?\\d+(?:\\.\\d+)?)");

    /**
     * Parses a flat JSON object string without external JSON libraries.
     */
    public static MissionInput fromJson(String json, XmlConfigReader.Defaults defaults) {
        MissionInput input = new MissionInput();
        if (defaults != null) {
            input.maxCenterOffsetMeters = defaults.maxCenterOffsetMeters;
            input.maxHeadingErrorDeg = defaults.maxHeadingErrorDeg;
            input.baseScore = defaults.baseScore;
            input.positionWeight = defaults.positionWeight;
            input.angleWeight = defaults.angleWeight;
            input.timeBonusMax = defaults.timeBonusMax;
            input.parTimeSeconds = defaults.parTimeSeconds;
            input.collisionPenalty = defaults.collisionPenalty;
            input.maxAllowedCollisions = defaults.maxAllowedCollisions;
            input.minPassScore = defaults.minPassScore;
        }

        if (json == null || json.isBlank()) {
            return input;
        }

        Map<String, String> map = new HashMap<>();
        Matcher matcher = KV_PATTERN.matcher(json);
        while (matcher.find()) {
            map.put(matcher.group(1), matcher.group(2));
        }

        input.centerOffsetMeters = getDouble(map, "centerOffsetMeters", input.centerOffsetMeters);
        input.headingErrorDeg = getDouble(map, "headingErrorDeg", input.headingErrorDeg);
        input.collisions = getInt(map, "collisions", input.collisions);
        input.elapsedSeconds = getDouble(map, "elapsedSeconds", input.elapsedSeconds);
        input.timedOut = getBool(map, "timedOut", input.timedOut);

        input.maxCenterOffsetMeters = getDouble(map, "maxCenterOffsetMeters", input.maxCenterOffsetMeters);
        input.maxHeadingErrorDeg = getDouble(map, "maxHeadingErrorDeg", input.maxHeadingErrorDeg);
        input.baseScore = getInt(map, "baseScore", input.baseScore);
        input.positionWeight = getDouble(map, "positionWeight", input.positionWeight);
        input.angleWeight = getDouble(map, "angleWeight", input.angleWeight);
        input.timeBonusMax = getInt(map, "timeBonusMax", input.timeBonusMax);
        input.parTimeSeconds = getDouble(map, "parTimeSeconds", input.parTimeSeconds);
        input.collisionPenalty = getInt(map, "collisionPenalty", input.collisionPenalty);
        input.maxAllowedCollisions = getInt(map, "maxAllowedCollisions", input.maxAllowedCollisions);
        input.minPassScore = getInt(map, "minPassScore", input.minPassScore);

        return input;
    }

    private static double getDouble(Map<String, String> map, String key, double fallback) {
        if (!map.containsKey(key)) return fallback;
        try {
            return Double.parseDouble(map.get(key));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static int getInt(Map<String, String> map, String key, int fallback) {
        if (!map.containsKey(key)) return fallback;
        try {
            return (int) Math.round(Double.parseDouble(map.get(key)));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static boolean getBool(Map<String, String> map, String key, boolean fallback) {
        if (!map.containsKey(key)) return fallback;
        return Boolean.parseBoolean(map.get(key));
    }
}
