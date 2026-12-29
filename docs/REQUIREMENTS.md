# Software and Hardware Requirements

## 1. Software Requirements
| Component | Requirement | Purpose |
|---|---|---|
| Operating System | Windows 10/11, Ubuntu 22.04+, or macOS 12+ | Host development & execution environment |
| Web Browser | Google Chrome 110+, Microsoft Edge 110+, or Firefox 110+ | WebGL 2.0 rendering, ES Modules, DOMParser |
| Java Runtime / JDK | OpenJDK / Oracle JDK 11 or newer | Compiles and runs `ScoringServer` (`com.sun.net.httpserver.HttpServer`) and `ScoringCLI` |
| PHP | PHP 8.0 or newer (XAMPP / Laragon / CLI) | Serves REST API (`php/api.php`) and handles validation & persistence |
| Database *(Optional)* | MySQL 8.0 or MariaDB 10.4+ | Persistent relational leaderboard & statistics (`php/schema.sql`) |
| Code Editor | Visual Studio Code or IntelliJ IDEA | Editing JS, Java, PHP, and XML sources |

## 2. Hardware Requirements (Minimum — Average Student Laptop)
| Resource | Minimum | Recommended |
|---|---|---|
| Processor | Dual-Core Intel Core i3 (8th Gen) / AMD Ryzen 3 | Quad-Core Intel Core i5 / AMD Ryzen 5 or higher |
| Memory (RAM) | 4 GB | 8 GB or higher |
| Graphics | Integrated GPU (Intel UHD 620 / Vega 8) with WebGL support | Dedicated or modern integrated GPU supporting 2048px shadow maps |
| Storage | 150 MB free disk space | 500 MB free disk space |
| Display | 1280 × 720 resolution | 1920 × 1080 resolution |
| Input Device | Standard Keyboard (`WASD` / Arrow keys) | Standard Keyboard + Mouse |
