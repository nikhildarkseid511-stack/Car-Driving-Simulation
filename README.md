# 🚗 Realistic Mini Driving Simulator

A lightweight 3D car driving and parking simulation game developed as a 3rd-year Computer Science Engineering academic project.

The game provides a simple real-world-inspired driving experience with 3D graphics, smooth vehicle controls, parking challenges, and a scoring system.

## 🎮 Features

- Realistic-looking 3D car model.
- 3D road and parking environment.
- Smooth car movement and steering.
- Acceleration, braking, and reverse controls.
- Parking missions and scoring system.
- Speedometer and game interface.
- Collision detection.
- Player score and leaderboard.
- Restart and pause functionality.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| Java | Game scoring and evaluation logic |
| JavaScript | Game engine and controls |
| Three.js | 3D graphics and rendering |
| PHP | Backend and leaderboard |
| XML | Game and environment configuration |
| MySQL | Player score storage (if configured) |
| HTML/CSS | Game interface |

## 💻 Requirements

- Windows 10/11
- Java JDK 17 or later
- PHP 8.0 or later
- XAMPP
- Modern web browser (Chrome recommended)
- WebGL-compatible graphics support

## 🚀 How to Run Locally

### Step 1: Download the project

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Or download the ZIP file and extract it.

### Step 2: Install XAMPP

Download XAMPP from:

https://www.apachefriends.org/

Install and open XAMPP Control Panel.

Start:
- Apache
- MySQL (if the project uses MySQL)

### Step 3: Move the project

Copy the project folder into:

```text
C:\xampp\htdocs\
```

For example:

```text
C:\xampp\htdocs\Realistic-Mini-Driving-Simulator\
```

### Step 4: Configure the database

If MySQL is used:

1. Open http://localhost/phpmyadmin/
2. Create the database specified in the project configuration.
3. Import the provided SQL file, if available.
4. Check the database credentials in the PHP configuration file.

### Step 5: Run the game

Open your browser and visit:

```text
http://localhost/Realistic-Mini-Driving-Simulator/
```

The game should load in your browser.

### Step 6: Run the Java module

If the Java module is provided separately, compile and run it using:

```bash
javac Main.java
java Main
```

Follow the project's Java integration instructions if the game uses a Java server or API.

## 🎮 Game Controls

| Key | Action |
|---|---|
| W / ↑ | Accelerate |
| S / ↓ | Brake / Reverse |
| A / ← | Steer Left |
| D / → | Steer Right |
| Space | Handbrake (if implemented) |
| Esc | Pause (if implemented) |

## 📁 Project Structure

```text
Realistic-Mini-Driving-Simulator/
│
├── index.html
├── css/
├── js/
├── assets/
├── php/
├── java/
├── config/
│   └── game-config.xml
├── database/
├── README.md
└── .gitignore
```

*The actual folder structure may differ depending on the implementation.*

## 🎯 Project Objective

The objective of this project is to demonstrate the practical application of multiple programming languages and technologies in developing a small interactive 3D game.

It combines frontend development, backend programming, Java logic, XML configuration, and 3D rendering.

## 👨‍🎓 Academic Project

**Project Type:** Third-Year CSE Assignment

**Project Name:** Realistic Mini Driving Simulator

**Category:** 3D Game Development

**Purpose:** Educational and Academic Demonstration

## 📜 License

This project is intended for educational and learning purposes.
