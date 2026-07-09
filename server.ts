import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Instantiate the GoogleGenAI SDK server-side (with telemetry header)
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // API Route for the AI Co-pilot
  app.post("/api/analyze", async (req, res) => {
    try {
      const { message, history } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      const systemInstruction = `You are "Smart Street Light Co-pilot", an expert IoT and Embedded Systems teacher and engineer.
The user is a student building a "Smart Street Light System" project.
You are helping them build, debug, document, and prepare their project for GitHub upload.

You have deep knowledge of the project's components:
1. Microcontroller: Arduino Uno (ATmega328P) or ESP8266
2. Light Sensor: LDR (Light Dependent Resistor) connected to digital pin 7
3. Motion Sensors: 3 IR (Infrared) sensors (IR1 connected to pin 8, IR2 to pin 12, IR3 to pin 13)
4. Actuators: 3 LED Street Lights (LED1 connected to pin 3, LED2 to pin 5, LED3 to pin 6). These use PWM pins for dim/bright modes.
5. Working logic:
   - During daytime (isNight is false): All LEDs are OFF (analogWrite 0).
   - During nighttime (isNight is true):
     - If motion is detected on an IR sensor, the corresponding LED glows brightly (analogWrite 255).
     - If no motion, the LED stays in dim mode to conserve energy (analogWrite 40).
   - This saves about 80% of energy during low-traffic hours!

Answer the user's questions in English. Offer clear and encouraging steps to deploy and structure their GitHub repo.

Do not use markdown titles higher than ###. Do not include secret keys in the response. Keep it structured and easy to understand.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          { role: "user", parts: [{ text: systemInstruction }] },
          ...(history || []).map((h: any) => ({
            role: h.role === "user" ? "user" : "model",
            parts: [{ text: h.text }]
          })),
          { role: "user", parts: [{ text: message }] }
        ],
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
