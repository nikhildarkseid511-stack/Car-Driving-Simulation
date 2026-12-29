# System Architecture & Role of Each Programming Language

Realistic Mini Driving Simulator follows a clean 4-tier architecture where each required technology performs a distinct, functional responsibility.

```text
+-------------------------------------------------------------------+
|  1. XML Configuration Layer (config/*.xml)                        |
|     vehicle.xml · environment.xml · mission.xml · scoring.xml     |
+---------------------------------+---------------------------------+
                                  | Parsed at startup (JS DOMParser & Java DOM)
                                  v
+---------------------------------+---------------------------------+
|  2. JavaScript + Three.js Game Engine (js/*.js, index.html, css/) |
|     3D WebGL scene, car physics, collisions, camera, HUD, menus   |
+----------------+----------------------------------+---------------+
                 | Telemetry JSON (POST :8081)      | Score Record (POST :8080)
                 v                                  v
+----------------+----------------+  +--------------+---------------+
|  3. Java Scoring Module         |  |  4. PHP Backend + MySQL/JSON |
|     ScoringServer (:8081)       |  |     api.php & db.php         |
|     ScoringEngine, XmlReader    |  |     Prepared PDO / Fallback  |
+---------------------------------+  +------------------------------+
```

## 1. XML — Declarative Configuration
- **Files:** `config/vehicle.xml`, `config/environment.xml`, `config/mission.xml`, `config/scoring.xml`.
- **Role:** Stores vehicle dimensions, acceleration/braking/steering physics, paint colors, 3D building/road/tree/sign coordinates, parking bay target tolerances, and score weights.
- **Runtime Impact:** Both `js/xmlLoader.js` (via browser `DOMParser`) and `java/src/com/driving/scoring/XmlConfigReader.java` (via `DocumentBuilderFactory`) parse these files directly. Editing XML immediately changes gameplay without modifying source code.

## 2. JavaScript (with Three.js & WebGL) — Real-Time 3D Engine & UI
- **Files:** `js/main.js`, `js/world.js`, `js/car.js`, `js/camera.js`, `js/textures.js`, `js/hud.js`, `js/xmlLoader.js`, `js/backendClient.js`.
- **Role:**
  - Renders the daytime 3D urban scene (sky gradient, directional sunlight shadows, procedural asphalt/grass/facade textures, sculpted sedan with steering and spinning wheels).
  - Runs the 60 FPS requestAnimationFrame simulation loop, keyboard input (`WASD`/Arrows/`Space`), Ackermann-style vehicle kinematics, and oriented bounding-box collision checks.
  - Manages menus, speedometer, mini-radar, pause/restart states, and asynchronous API communication.

## 3. Java — Core Scoring & Performance Evaluation System
- **Files:** `ScoringEngine.java`, `ScoringServer.java`, `ScoringCLI.java`, `MissionInput.java`, `EvaluationResult.java`, `XmlConfigReader.java`.
- **Role:**
  - Encapsulates mission evaluation rules cleanly on the JVM: positional accuracy, heading alignment, time bonus calculation, collision deductions, pass/fail determination, and letter grading (`S` to `F`).
  - Runs as a zero-dependency HTTP microservice (`com.sun.net.httpserver.HttpServer` on port `8081`) with CORS support, and also provides a CLI mode (`ScoringCLI`) with built-in automated unit tests.

## 4. PHP (with MySQL / JSON Fallback) — Backend API & Persistence
- **Files:** `php/api.php`, `php/db.php`, `php/config.php`, `php/evaluate.php`, `php/schema.sql`.
- **Role:**
  - Validates and sanitizes incoming score submissions (name sanitization, strict numeric range checks, grade allow-list).
  - Persists player profiles, session telemetry, and aggregate statistics to MySQL using **PDO prepared statements** (`INSERT ... ON DUPLICATE KEY UPDATE`, parameterized `SELECT`/`LIMIT`).
  - Automatically falls back to file-locked JSON storage (`php/storage/leaderboard.json` and `stats.json`) when MySQL is not running, ensuring seamless college lab demos.
