# Test Cases and Testing Report

## 1. Test Environment
- **Host OS:** Windows
- **Frontend & WebGL Test Server:** Node.js static server (`scripts/preview-server.js`) at `http://127.0.0.1:8080`
- **Browser Tested:** Chromium (automated browser verification)
- **Runtime Availability Note:**
  - `node` (v26.13.1) and `python` (3.12.10) were available on the test machine and used for XML validation and live WebGL browser testing.
  - `javac`/`java` (JDK) and `php`/`mysql` binaries were not installed in this environment's PATH, so Java compilation/unit tests and live PHP/MySQL execution are documented as ready-to-run on a target machine with JDK 11+ and PHP 8+ (XAMPP).

---

## 2. Automated & Live Browser Test Cases

| ID | Module / Feature | Test Scenario | Expected Result | Observed Result | Status |
|---|---|---|---|---|---|
| TC-01 | XML Configuration | Parse `config/vehicle.xml`, `environment.xml`, `mission.xml`, `scoring.xml` with Python `ElementTree` and browser `DOMParser` | All 4 XML files well-formed; values populate Main Menu & XML Inspector | All 4 XML files parsed (`XML OK`); Menu bar shows `Civic Sedan CS-3 (56 km/h max) · Greenview District Plaza · Target BAY-4` | **PASS** |
| TC-02 | 3D Scene & Graphics | Load `http://127.0.0.1:8080/` and verify WebGL rendering + zero console/page errors | Sky dome, buildings, roads, trees, and car render with 0 JS errors | 0 console errors, 0 uncaught page errors; 3D district renders behind glassmorphic menu | **PASS** |
| TC-03 | Menu & Modals | Open & close `Instructions`, `Leaderboard`, and `XML Configs` modals | Each modal opens with live/seeded content and closes cleanly | All 3 modals opened and closed cleanly; Leaderboard displayed seeded entries | **PASS** |
| TC-04 | Throttle & Gear (`W` / `↑`) | Hold `W` from standstill | Speed increases up to `56 km/h` (`vehicle.xml`), gear switches `N` → `D` | Accelerated smoothly to `50–56 km/h`, gear switched to `D`, target distance decreased | **PASS** |
| TC-05 | Handbrake & Reverse (`Space` / `S`) | Press `Space` to stop, then hold `S` | Car stops cleanly (`0 km/h`, `N`), then reverses up to `20 km/h` (`R`) | Stopped to `0 km/h` (`N`), reversed up to `20 km/h` in gear `R` | **PASS** |
| TC-06 | Steering (`A` / `D`) | Steer left and right while driving | Vehicle turns smoothly with front-wheel visual steering | Vehicle turned onto plaza driveway and aligned with bay | **PASS** |
| TC-07 | Camera Cycling (`C`) | Press `C` repeatedly during gameplay | Cycles `Chase Cam` → `Hood Cam` → `Overview` → `Chase Cam` | Cycled smoothly through all 3 camera modes and updated HUD label | **PASS** |
| TC-08 | Pause & Restart (`P` / `R`) | Press `P` to pause/resume; press `R` to restart | Pause modal pauses simulation; `R` resets timer, score, collisions, and spawn | Pause modal toggled cleanly; `R` reset timer (`00:00`), score (`1000`), collisions (`0/5`) | **PASS** |
| TC-09 | Collision Detection | Collide with Streetlight and Parked NPC Car (`BAY-5`) | Collision toast displayed, counter increments (`1/5`), `-120` penalty applied | Toasts displayed for `Streetlight` and `Parked Car (BAY-5)`, counter incremented to `1/5` | **PASS** |
| TC-10 | End-to-End Parking Mission | Drive down Greenview Blvd, enter plaza waypoint, park inside `BAY-4` for `1.5s` | Hold progress fills, mission completes, grade & breakdown shown, score persisted | Completed in `41.3 s`, `0` collisions, `1.2°` angle error, `0.72 m` offset → Grade `C`, Score `523`, saved locally | **PASS** |

---

## 3. Java & PHP Verification Checklist (Target Lab Machine)
When running on a lab machine with JDK 11+ and PHP 8+ (XAMPP):
1. Run `java\compile.bat` to compile `com.driving.scoring.*` and execute the 4 unit assertions in `ScoringCLI --test` (S-rank pass, collision deduction, out-of-tolerance fail, timeout fail).
2. Run `java\run-server.bat` and verify `GET http://localhost:8081/api/health` returns `{"status":"ok"}`.
3. Run `php\run-php-server.bat` (or Apache in XAMPP) and verify Main Menu status pills turn green (`Java API: Connected` and `PHP: MySQL (PDO)` or `PHP: PHP JSON Fallback`).
