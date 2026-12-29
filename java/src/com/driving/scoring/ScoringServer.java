package com.driving.scoring;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

/**
 * Lightweight standalone HTTP microservice powered by the JDK's built-in HttpServer.
 * Exposes REST endpoints for the JavaScript game engine and PHP backend:
 *   GET  /api/health
 *   POST /api/evaluate
 */
public class ScoringServer {
    private static final int DEFAULT_PORT = 8081;

    public static void main(String[] args) throws IOException {
        int port = DEFAULT_PORT;
        if (args.length > 0) {
            try {
                port = Integer.parseInt(args[0]);
            } catch (NumberFormatException ignored) {
                port = DEFAULT_PORT;
            }
        }

        File projectRoot = resolveProjectRoot();
        XmlConfigReader.Defaults defaults = XmlConfigReader.loadFromProjectConfig(projectRoot);
        ScoringEngine engine = new ScoringEngine(defaults);

        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);

        server.createContext("/api/health", exchange -> {
            addCorsHeaders(exchange.getResponseHeaders());
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            sendJson(exchange, 200,
                    "{\"status\":\"ok\",\"service\":\"Java ScoringServer\",\"port\":" + port + "}");
        });

        server.createContext("/api/evaluate", exchange -> {
            addCorsHeaders(exchange.getResponseHeaders());
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                sendJson(exchange, 405, "{\"error\":\"Method not allowed. Use POST.\"}");
                return;
            }

            try {
                String body = readBody(exchange.getRequestBody());
                MissionInput input = MissionInput.fromJson(body, defaults);
                EvaluationResult result = engine.evaluate(input);
                sendJson(exchange, 200, result.toJson());
            } catch (Exception ex) {
                sendJson(exchange, 400, "{\"error\":\"Invalid telemetry payload\"}");
            }
        });

        server.setExecutor(null);
        server.start();
        System.out.println("===================================================");
        System.out.println(" Java ScoringServer listening on http://localhost:" + port);
        System.out.println(" Endpoints: GET /api/health | POST /api/evaluate");
        System.out.println("===================================================");
    }

    static File resolveProjectRoot() {
        File cwd = new File(System.getProperty("user.dir"));
        if (new File(cwd, "config/scoring.xml").exists()) {
            return cwd;
        }
        File parent = cwd.getParentFile();
        if (parent != null && new File(parent, "config/scoring.xml").exists()) {
            return parent;
        }
        return cwd;
    }

    private static void addCorsHeaders(Headers headers) {
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Content-Type");
        headers.set("Content-Type", "application/json; charset=UTF-8");
    }

    private static String readBody(InputStream is) throws IOException {
        return new String(is.readAllBytes(), StandardCharsets.UTF_8);
    }

    private static void sendJson(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}
