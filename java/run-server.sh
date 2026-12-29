#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
javac -d out src/com/driving/scoring/*.java
java -cp out com.driving.scoring.ScoringCLI --test
java -cp out com.driving.scoring.ScoringServer 8081
