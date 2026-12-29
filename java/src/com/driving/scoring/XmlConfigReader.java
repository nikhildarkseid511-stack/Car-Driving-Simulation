package com.driving.scoring;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.File;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Reads default mission tolerances and scoring parameters directly from
 * config/mission.xml and config/scoring.xml using standard Java DOM XML parsing.
 */
public class XmlConfigReader {

    public static class GradeRule {
        public final String letter;
        public final int minScore;
        public final String label;

        public GradeRule(String letter, int minScore, String label) {
            this.letter = letter;
            this.minScore = minScore;
            this.label = label;
        }
    }

    public static class Defaults {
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
        public List<GradeRule> grades = new ArrayList<>();
    }

    public static Defaults loadFromProjectConfig(File projectRoot) {
        Defaults d = new Defaults();
        // Built-in fallback grade rules
        d.grades.add(new GradeRule("S", 1100, "Master Driver"));
        d.grades.add(new GradeRule("A", 920, "Precision Parker"));
        d.grades.add(new GradeRule("B", 760, "Skilled Driver"));
        d.grades.add(new GradeRule("C", 500, "Licensed Pass"));
        d.grades.add(new GradeRule("F", 0, "Needs Practice"));

        if (projectRoot == null) return d;

        try {
            File missionFile = new File(projectRoot, "config/mission.xml");
            if (missionFile.exists()) {
                Document doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(missionFile);
                d.maxCenterOffsetMeters = readDouble(doc, "maxCenterOffsetMeters", d.maxCenterOffsetMeters);
                d.maxHeadingErrorDeg = readDouble(doc, "maxHeadingErrorDeg", d.maxHeadingErrorDeg);
            }

            File scoringFile = new File(projectRoot, "config/scoring.xml");
            if (scoringFile.exists()) {
                Document doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(scoringFile);
                d.baseScore = (int) Math.round(readDouble(doc, "baseScore", d.baseScore));
                d.positionWeight = readDouble(doc, "positionWeight", d.positionWeight);
                d.angleWeight = readDouble(doc, "angleWeight", d.angleWeight);
                d.timeBonusMax = (int) Math.round(readDouble(doc, "timeBonusMax", d.timeBonusMax));
                d.parTimeSeconds = readDouble(doc, "parTimeSeconds", d.parTimeSeconds);
                d.collisionPenalty = (int) Math.round(readDouble(doc, "collisionPenalty", d.collisionPenalty));
                d.maxAllowedCollisions = (int) Math.round(readDouble(doc, "maxAllowedCollisions", d.maxAllowedCollisions));
                d.minPassScore = (int) Math.round(readDouble(doc, "minPassScore", d.minPassScore));

                NodeList gradeNodes = doc.getElementsByTagName("grade");
                if (gradeNodes.getLength() > 0) {
                    List<GradeRule> parsed = new ArrayList<>();
                    for (int i = 0; i < gradeNodes.getLength(); i++) {
                        Element el = (Element) gradeNodes.item(i);
                        String letter = el.getAttribute("letter");
                        int minScore = Integer.parseInt(el.getAttribute("minScore"));
                        String label = el.getAttribute("label");
                        parsed.add(new GradeRule(letter, minScore, label));
                    }
                    parsed.sort(Comparator.comparingInt((GradeRule g) -> g.minScore).reversed());
                    d.grades = parsed;
                }
            }
        } catch (Exception ex) {
            System.err.println("[XmlConfigReader] Using built-in defaults (" + ex.getMessage() + ")");
        }

        return d;
    }

    private static double readDouble(Document doc, String tagName, double fallback) {
        NodeList nodes = doc.getElementsByTagName(tagName);
        if (nodes.getLength() == 0) return fallback;
        try {
            return Double.parseDouble(nodes.item(0).getTextContent().trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
