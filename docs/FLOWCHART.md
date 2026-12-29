# Game Logic & System Flowchart

```mermaid
flowchart TD
    A["Start Application (index.html)"] --> B["Load XML Configs (vehicle, environment, mission, scoring)"]
    B --> C["Build Three.js 3D Scene, Lighting & Car"]
    C --> D["Check Java (:8081) & PHP (:8080) Health"]
    D --> E["Display Main Menu (Enter Driver Name)"]
    E --> F{"Player Action"}
    F -->|Leaderboard| G["Fetch GET php/api.php?action=leaderboard"]
    G --> E
    F -->|Start Mission| H["Spawn Car at Boulevard & Start Timer"]

    H --> I["Frame Loop: Read Keyboard (W/A/S/D, Arrows, Space, C, P, R)"]
    I --> J{"Paused or Restart?"}
    J -->|Pause| K["Show Pause Modal"]
    K -->|Resume| I
    K -->|Restart| H
    J -->|Active| L["Update Car Kinematics, Steering & Wheel Spin"]

    L --> M{"Collision Detected?"}
    M -->|Yes| N["Increment Collisions & Show Toast"]
    N --> O{"Collisions > Max Allowed?"}
    O -->|Yes| S["End Mission (Fail)"]
    O -->|No| P["Check Plaza Waypoint & Target Bay"]
    M -->|No| P

    P --> Q{"Inside Bay Tolerance & Stopped?"}
    Q -->|Yes| R["Increment Hold Timer"]
    R --> T{"Hold >= 1.5s?"}
    T -->|Yes| U["End Mission (Evaluate Parking)"]
    T -->|No| V["Update Chase Camera & HUD"]
    Q -->|No| W{"Time >= Max Limit?"}
    W -->|Yes| S
    W -->|No| V
    V --> I

    U --> X["POST Telemetry to Java ScoringServer (:8081/api/evaluate)"]
    S --> X
    X --> Y["Java Computes Accuracy, Time Bonus, Penalties, Grade & Pass/Fail"]
    Y --> Z["POST Result to PHP Backend (php/api.php?action=submit_score)"]
    Z --> AA["Display Mission Completion Screen & Grade Badge"]
    AA --> AB{"Play Again or Menu?"}
    AB -->|Restart| H
    AB -->|Main Menu| E
```
