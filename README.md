# Smart Street Light System (IoT Project) 🌙🚥

[![React](https://img.shields.io/badge/Frontend-React%2019-teal?style=flat-squared&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-blue?style=flat-squared&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS-06b6d4?style=flat-squared&logo=tailwindcss)](https://tailwindcss.com)
[![Arduino](https://img.shields.io/badge/Hardware-Arduino%20Uno-00979D?style=flat-squared&logo=arduino)](https://www.arduino.cc)
[![Gemini](https://img.shields.io/badge/AI-Gemini%203.5%20Flash-deepskyblue?style=flat-squared&logo=google)](https://ai.google.dev)

An interactive **IoT-based Automated Street Lighting Solution** that dynamically regulates lighting brightness based on real-time ambient daylight conditions and road vehicle/pedestrian movement. 

---

## 💡 System Architecture & Working Logic

The system is controlled by an **Arduino Uno (ATmega328P)** microcontroller, which receives inputs from an LDR and three IR motion sensors to dynamically dim/brighten three LED streetlights:

1. **Light Detection (Day/Night transition):**
   - The **LDR** monitors ambient sunlight levels.
   - **Daytime (isNight = false):** All streetlights are completely turned **OFF** (0% power) to prevent unnecessary electricity consumption.
   - **Nighttime (isNight = true):** The streetlights activate automatically in **Dim Mode** (15% power / PWM 40) to maintain low-intensity safety illumination.

2. **Smart Traffic-Based Power Allocation:**
   - Three **IR sensors** are positioned near the streetlights (LED1, LED2, LED3).
   - When a vehicle or pedestrian approaches a zone, the corresponding IR sensor triggers a **HIGH** state.
   - The microcontroller immediately shifts that specific streetlight to **Bright Mode** (100% power / PWM 255) to provide optimal visibility.
   - Once the entity passes and no motion is detected, the light gracefully returns to **Dim Mode**.

This design achieves up to **80% energy savings** during low-traffic night hours!

---

## 🔌 Hardware Wiring & Pin Mapping

| Hardware Component | Arduino Uno Pin | Mode | Pin Function |
| :--- | :---: | :---: | :--- |
| **LDR Sensor Module** | **Pin 7** | `INPUT` | Daylight Intensity Monitor |
| **IR Sensor 1 (Motion 1)** | **Pin 8** | `INPUT` | Street Light 1 Trigger |
| **IR Sensor 2 (Motion 2)** | **Pin 12** | `INPUT` | Street Light 2 Trigger |
| **IR Sensor 3 (Motion 3)** | **Pin 13** | `INPUT` | Street Light 3 Trigger |
| **Street Light 1 LED** | **Pin 3 (PWM)** | `OUTPUT` | Light intensity output (0 - 255) |
| **Street Light 2 LED** | **Pin 5 (PWM)** | `OUTPUT` | Light intensity output (0 - 255) |
| **Street Light 3 LED** | **Pin 6 (PWM)** | `OUTPUT` | Light intensity output (0 - 255) |

---

## 📂 Repository Structure

When uploading to GitHub, structure your repository files as follows:

```text
Smart-Street-Light-System/
├── src/                      # React Frontend Dashboard Code
├── Arduino/
│   └── SmartStreetLight.ino   # Arduino IDE Sketch File
├── docs/
│   └── Project_Report.pdf    # College Report PDF File
├── package.json              # Full-stack Configuration
├── README.md                 # Project README Profile
└── server.ts                 # Express Backend Server (Gemini AI assistant)
```

---

## 🚀 How to Run the Interactive Simulator locally

This repository includes a gorgeous, interactive full-stack **virtual environment simulator** where you can spawn cars or pedestrians, drag a slider to transition from day to night, monitor real-time serial logs, and chat with a custom AI tutor.

To run the simulator locally:
1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/Smart-Street-Light-System.git
   cd Smart-Street-Light-System
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set your Gemini API key in `.env`:
   ```env
   GEMINI_API_KEY="YOUR_KEY_HERE"
   ```
4. Start the application:
   ```bash
   npm run dev
   ```
5. Open your browser at `http://localhost:3000` to interact with the system.
