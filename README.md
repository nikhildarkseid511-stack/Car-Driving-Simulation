# Realistic Mini Driving Simulator

A lightweight, realistic 3D urban driving and precision parking simulator built as a 3rd-year Computer Science Engineering college assignment. It integrates **JavaScript (Three.js + WebGL)**, **Java (JDK HttpServer Scoring Engine)**, **PHP (REST API + MySQL PDO / JSON Fallback)**, and **XML (Data-Driven Configuration)**.

---

## Project Folder Structure

```text
realistic-mini-driving-simulator/
├── index.html                          # Main application entry point & UI screens
├── css/
│   └── styles.css                      # Modern glassmorphic HUD & menu styling
├── vendor/
│   └── three/                          # Local Three.js ES modules (three.module.js, three.core.js)
├── config/
│   ├── vehicle.xml                     # Car dimensions, physics, colors, chase camera
│   ├── environment.xml                 # Roads, plaza parking lot, buildings, trees, lights, signs
│   ├── mission.xml                     # Spawn, waypoint, target bay, parking tolerances
│   └── scoring.xml                     # Score weights, time bonus, collision penalty, grade thresholds
├── js/
│   ├── main.js                         # Game loop, state machine, keyboard controls, mission logic
│   ├── xmlLoader.js                    # Native DOMParser loader for all 4 XML configs
│   ├── textures.js                     # Procedural CanvasTextures (asphalt, grass, facades, signs)
│   ├── world.js                        # 3D district builder, daytime sky/shadows & colliders
│   ├── car.js                          # 3D sedan builder, wheel steering/spin & OBB collisions
│   ├── camera.js                       # Smooth damped chase/hood/overview camera
│   ├── hud.js                          # Speedometer, gear display, radar, timer, progress bar
│   └── backendClient.js                # Connects to Java (:8081) & PHP (:8080) with safe fallbacks
├── java/
│   ├── src/com/driving/scoring/
│   │   ├── MissionInput.java           # Telemetry & threshold model + JSON parser
│   │   ├── EvaluationResult.java       # Score, grade & pass/fail result + JSON serializer
│   │   ├── XmlConfigReader.java        # Reads config/mission.xml & config/scoring.xml via DOM
│   │   ├── ScoringEngine.java          # Core parking accuracy, collision & grade calculation
│   │   ├── ScoringServer.java          # Built-in JDK HttpServer on port 8081 with CORS
│   │   └── ScoringCLI.java             # CLI runner & built-in unit tests (--test / --json)
│   ├── compile.bat                     # Compile & run Java unit tests (Windows)
│   ├── run-server.bat                  # Start Java ScoringServer on port 8081 (Windows)
│   └── run-server.sh                   # Compile, test & start Java ScoringServer (Linux/macOS)
├── php/
│   ├── config.php                      # MySQL credentials, JSON storage paths & Java URL
│   ├── schema.sql                      # MySQL schema (players & game_sessions tables)
│   ├── db.php                          # PDO prepared statements + automatic JSON file fallback
│   ├── api.php                         # REST endpoints: health, submit_score, leaderboard, stats
│   ├── evaluate.php                    # Optional PHP -> Java bridge endpoint
│   ├── run-php-server.bat              # Start PHP built-in web server on port 8080 (Windows)
│   ├── run-php-server.sh               # Start PHP built-in web server on port 8080 (Linux/macOS)
│   └── storage/
│       ├── leaderboard.json            # Fallback leaderboard storage (pre-seeded)
│       └── stats.json                  # Fallback aggregate statistics
├── scripts/
│   └── preview-server.js               # Optional Node.js static server for frontend preview
└── docs/
    ├── PROJECT_SYNOPSIS.md             # College submission synopsis
    ├── REQUIREMENTS.md                 # Software & hardware requirements
    ├── ARCHITECTURE_AND_LANGUAGES.md   # Role of Java, JavaScript, PHP & XML
    ├── ER_DIAGRAM.md                   # Database Entity-Relationship diagram
    ├── FLOWCHART.md                    # Game & backend logic flowchart
    └── TEST_REPORT.md                  # Test cases & verification report
```

---

## Setup & Execution Guide

### Prerequisites
- **Modern Web Browser** with WebGL support (Chrome, Edge, Firefox)
- **JDK 11 or higher** (`javac` and `java`) for the Java Scoring Engine
- **PHP 8.0 or higher** (or **XAMPP / Laragon / WAMP**) for the PHP backend
- **MySQL 8.0 / MariaDB** *(optional — PHP automatically falls back to `php/storage/*.json` if MySQL is not running)*

### Step 1: Optional MySQL Setup (XAMPP / MySQL Workbench)
1. Start MySQL (via XAMPP Control Panel or MySQL service).
2. Import `php/schema.sql` using phpMyAdmin or MySQL CLI:
   ```sql
   SOURCE php/schema.sql;
   ```
3. Verify credentials in `php/config.php` (`host: 127.0.0.1`, `dbname: driving_simulator`, `user: root`, `password: ""`).

### Step 2: Compile & Start the Java Scoring Server (Port 8081)
Open a terminal in `realistic-mini-driving-simulator`:
- **Windows:**
  ```bat
  java\compile.bat
  java\run-server.bat
  ```
- **Linux / macOS:**
  ```bash
  ./java/run-server.sh
  ```
This compiles `ScoringEngine`, runs the 4 built-in Java unit tests, and starts `ScoringServer` on `http://localhost:8081`.

### Step 3: Start the PHP Web Server (Port 8080)
Open a second terminal in `realistic-mini-driving-simulator`:
- **Windows:**
  ```bat
  php\run-php-server.bat
  ```
- **Linux / macOS:**
  ```bash
  ./php/run-php-server.sh
  ```
*(Or copy the project folder into `C:\xampp\htdocs\realistic-mini-driving-simulator` and start Apache in XAMPP.)*

### Step 4: Play the Game
Open your browser and visit:
- `http://localhost:8080` (with PHP built-in server), or
- `http://localhost/realistic-mini-driving-simulator/` (with XAMPP Apache).

On the Main Menu, verify the top status pills:
- **Java API: Connected**
- **PHP: MySQL (PDO)** *(or `PHP: PHP JSON Fallback` if MySQL is stopped)*

> **Frontend-Only Quick Preview (Node.js):** If you only want to preview the 3D WebGL simulation without installing PHP or JDK first, run `node scripts/preview-server.js` and open `http://127.0.0.1:8080`. The game remains playable using its built-in browser fallback.

---

## Controls
| Key | Action |
|---|---|
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / Reverse |
| `A` / `←` | Steer Left |
| `D` / `→` | Steer Right |
| `Space` | Handbrake |
| `C` | Cycle Camera (Chase / Hood / Overview) |
| `R` | Restart Mission |
| `P` / `Esc` | Pause / Resume |

---

## Demonstrating XML Configuration Impact
Edit any value in `config/*.xml` and refresh the browser (no build step required):
- Change `<maxSpeedKmh>` or `<bodyColor>` in `config/vehicle.xml` to immediately alter car top speed or paint color.
- Add or resize `<building>` or `<tree>` elements in `config/environment.xml` to modify the 3D city layout and collision bounds.
- Adjust `<maxCenterOffsetMeters>` or `<holdDurationSeconds>` in `config/mission.xml` to tighten or relax parking rules.
- Adjust `<collisionPenalty>` or `<baseScore>` in `config/scoring.xml` (restart `ScoringServer` if running) to alter scoring behavior.
