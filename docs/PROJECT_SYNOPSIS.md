# Project Synopsis: Realistic Mini Driving Simulator

## 1. Title of the Project
**Realistic Mini Driving Simulator**

## 2. Course & Academic Context
3rd-Year Computer Science & Engineering Mini-Project demonstrating multi-language full-stack architecture combining real-time 3D WebGL graphics, object-oriented backend scoring, server-side persistence, and declarative XML configuration.

## 3. Problem Statement
Conventional beginner driving games are often built as single-language monolithic scripts with hardcoded parameters and minimal visual realism. Real-world simulation software separates rendering and physics from configuration data, evaluation engines, and persistence services. This project demonstrates a clean, modular, college-scale driving simulator that uses **JavaScript (Three.js)**, **Java**, **PHP**, and **XML** in clearly defined roles.

## 4. Objectives
- Render a natural, daytime, realistic-looking miniature urban district in real time using Three.js and WebGL with soft shadows, sky gradient, asphalt textures, architectural facades, trees, streetlights, and traffic signs.
- Implement responsive vehicle kinematics (acceleration, braking, reverse, speed-sensitive front-wheel steering, wheel rotation, suspension tilt, and oriented bounding-box collision detection).
- Externalize vehicle physics, world layout, mission tolerances, and scoring weights into structured XML files loaded dynamically at runtime.
- Offload mission evaluation (parking accuracy, collision penalties, time bonus, pass/fail logic, and grade assignment) to a dedicated Java microservice (`ScoringServer`).
- Persist player scores, completion accuracy, and aggregate statistics using a PHP REST API backed by MySQL prepared statements (with automatic JSON file fallback).

## 5. Scope of the Project
The simulator focuses on a single urban plaza mission ("Downtown Bay Parking") where the player drives along Greenview Boulevard, navigates into the plaza parking lot, avoids parked vehicles and street furniture, and parks accurately inside Bay #4. Upon completion, performance telemetry is evaluated by Java and saved by PHP to the leaderboard.

## 6. Key Features
- Smooth chase, hood, and overview cameras.
- Live HUD with SVG radial speedometer, gear indicator (`D`/`N`/`R`), mini-radar, timer, collision counter, and bay alignment progress bar.
- Built-in XML Configuration Inspector modal for live demonstration during project viva.
- Graceful offline fallbacks so the simulation never crashes if a secondary service is stopped.
