/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Sun,
  Moon,
  Download,
  Copy,
  Check,
  Send,
  Sparkles,
  Info,
  Terminal,
  Cpu,
  RefreshCw,
  Lightbulb,
  Zap,
  Github,
  Award,
  Play,
  Pause,
  UserPlus,
  Car,
  ChevronRight,
  Gauge,
  Activity,
  Code,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Clock
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts";
import { arduinoCode, pinConnections } from "./codeData";
import { TrafficItem, SensorState, LEDState, MetricHistory, LogEntry, TrafficType } from "./types";

export default function App() {
  // Navigation / Tabs
  const [activeTab, setActiveTab] = useState<"simulator" | "code" | "ai">("simulator");

  // Environmental State
  const [ldrValue, setLdrValue] = useState<number>(850); // 0 to 1023 (higher is darker, default Night)
  const [isNight, setIsNight] = useState<boolean>(true);
  
  // Traffic state
  const [traffic, setTraffic] = useState<TrafficItem[]>([]);
  const [autoTraffic, setAutoTraffic] = useState<boolean>(true);
  const [trafficCounter, setTrafficCounter] = useState<number>(0);

  // Manual Trigger state for IR Sensors
  const [ir1Manual, setIr1Manual] = useState<boolean>(false);
  const [ir2Manual, setIr2Manual] = useState<boolean>(false);
  const [ir3Manual, setIr3Manual] = useState<boolean>(false);

  // Live calculated state for IRs (combines traffic position and manual override)
  const [ir1Active, setIr1Active] = useState<boolean>(false);
  const [ir2Active, setIr2Active] = useState<boolean>(false);
  const [ir3Active, setIr3Active] = useState<boolean>(false);

  // LED Brightness values (0-255)
  const [leds, setLeds] = useState<LEDState>({ led1: 0, led2: 0, led3: 0 });

  // Serial Monitor Logs
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Telemetry History for charts
  const [history, setHistory] = useState<MetricHistory[]>([]);
  const [timeCounter, setTimeCounter] = useState<number>(0);

  // Copied states for buttons
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // AI Chat state
  const [chatInput, setChatInput] = useState<string>("");
  const [chatHistory, setChatHistory] = useState<{ role: "user" | "assistant"; text: string }[]>([
    {
      role: "assistant",
      text: "Hello! I am your Smart Street Light AI Co-pilot. 🌟\n\nFeel free to ask me any questions about your project's GitHub upload, circuit wiring, or Arduino code! I'm here to help you."
    }
  ]);
  const [aiTyping, setAiTyping] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // ----------------------------------------------------------------
  // 1. Initial configuration & Logs setup
  // ----------------------------------------------------------------
  useEffect(() => {
    addLog("--- Smart Street Light IoT Board Booted ---", "success");
    addLog("LDR Pin 7: Initialized", "info");
    addLog("IR Pins [8, 12, 13]: Initialized", "info");
    addLog("LED PWM Pins [3, 5, 6]: Initialized", "info");
    addLog("Serial output baud rate set to 9600 bps", "info");
  }, []);

  // Sync isNight with LDR value
  useEffect(() => {
    const night = ldrValue > 512;
    if (night !== isNight) {
      setIsNight(night);
      addLog(
        night
          ? "LDR threshold exceeded: NIGHTTIME mode activated."
          : "LDR threshold cleared: DAYTIME mode activated. All street lights OFF.",
        night ? "warn" : "info"
      );
    }
  }, [ldrValue, isNight]);

  // Handle auto traffic generator
  useEffect(() => {
    if (!autoTraffic) return;

    const interval = setInterval(() => {
      // 15% chance to spawn a car or pedestrian
      const rand = Math.random();
      if (rand < 0.08) {
        spawnTraffic("car");
      } else if (rand < 0.12) {
        spawnTraffic("pedestrian");
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [autoTraffic]);

  // Main simulation tick loop (running every 50ms to animate traffic)
  useEffect(() => {
    const tick = setInterval(() => {
      // 1. Update positions of traffic items
      setTraffic((prev) =>
        prev
          .map((item) => ({ ...item, position: item.position + item.speed }))
          .filter((item) => item.position <= 100)
      );
    }, 50);

    return () => clearInterval(tick);
  }, []);

  // Update sensor trigger checks based on vehicle positions and manual overrides
  useEffect(() => {
    // Street lights are physically placed at positions: 22%, 52%, 82%
    // A vehicle triggers the IR sensor if it's within a +/- 10% tolerance zone of that streetlight
    const trafficTrigger1 = traffic.some((t) => t.position >= 12 && t.position <= 32);
    const trafficTrigger2 = traffic.some((t) => t.position >= 42 && t.position <= 62);
    const trafficTrigger3 = traffic.some((t) => t.position >= 72 && t.position <= 92);

    const active1 = trafficTrigger1 || ir1Manual;
    const active2 = trafficTrigger2 || ir2Manual;
    const active3 = trafficTrigger3 || ir3Manual;

    // Log transitions of IR sensors
    if (active1 !== ir1Active) {
      addLog(`IR Sensor 1: ${active1 ? "MOTION DETECTED 🚗" : "No motion"}`, active1 ? "success" : "info");
    }
    if (active2 !== ir2Active) {
      addLog(`IR Sensor 2: ${active2 ? "MOTION DETECTED 🚶" : "No motion"}`, active2 ? "success" : "info");
    }
    if (active3 !== ir3Active) {
      addLog(`IR Sensor 3: ${active3 ? "MOTION DETECTED 🚗" : "No motion"}`, active3 ? "success" : "info");
    }

    setIr1Active(active1);
    setIr2Active(active2);
    setIr3Active(active3);
  }, [traffic, ir1Manual, ir2Manual, ir3Manual]);

  // Update LED brightnesses according to LDR & IR state
  useEffect(() => {
    if (!isNight) {
      // Day -> LEDs OFF
      setLeds({ led1: 0, led2: 0, led3: 0 });
    } else {
      // Night -> Bright (255) if motion, Dim (40) if static
      setLeds({
        led1: ir1Active ? 255 : 40,
        led2: ir2Active ? 255 : 40,
        led3: ir3Active ? 255 : 40
      });
    }
  }, [isNight, ir1Active, ir2Active, ir3Active]);

  // Keep logs scrolled down
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Keep chat scrolled down
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, aiTyping]);

  // Telemetry gathering loop for charts (every 1.5s)
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeCounter((t) => t + 1);

      // Calculations:
      // Traditional Continuous Streetlights at night consume 10W per bulb = 30W total
      // Daytime standard consumes 0W
      // Smart System consumes:
      // Daytime: 0W
      // Nighttime: dim = 1.5W, bright = 10W
      const standardPower = isNight ? 30 : 0;
      let smartPower = 0;
      if (isNight) {
        smartPower += leds.led1 === 255 ? 10 : 1.5;
        smartPower += leds.led2 === 255 ? 10 : 1.5;
        smartPower += leds.led3 === 255 ? 10 : 1.5;
      }

      // Rounding
      const roundedSmart = parseFloat(smartPower.toFixed(1));
      const roundedStandard = parseFloat(standardPower.toFixed(1));
      const savings = roundedStandard > 0 ? ((roundedStandard - roundedSmart) / roundedStandard) * 100 : 0;

      const dateStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      setHistory((prev) => {
        const updated = [...prev, { time: dateStr, standard: roundedStandard, smart: roundedSmart, savings: parseFloat(savings.toFixed(0)) }];
        // keep last 15 points
        if (updated.length > 15) {
          updated.shift();
        }
        return updated;
      });
    }, 1500);

    return () => clearInterval(interval);
  }, [isNight, leds]);

  // ----------------------------------------------------------------
  // Helper Actions
  // ----------------------------------------------------------------
  const addLog = (message: string, type: "info" | "success" | "warn" | "error" = "info") => {
    const timestamp = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [...prev, { timestamp, message, type }]);
  };

  const spawnTraffic = (type: TrafficType) => {
    const speed = type === "car" ? 1.4 : 0.45;
    const newItem: TrafficItem = {
      id: `traffic-${trafficCounter}-${Date.now()}`,
      type,
      position: 0,
      speed
    };
    setTraffic((prev) => [...prev, newItem]);
    setTrafficCounter((c) => c + 1);
    addLog(`Spawned ${type === "car" ? "Vehicle 🚗" : "Pedestrian 🚶"} entering roadway.`, "info");
  };

  const clearTraffic = () => {
    setTraffic([]);
    addLog("Cleared all traffic entities from simulator.", "warn");
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(arduinoCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadCode = () => {
    const element = document.createElement("a");
    const file = new Blob([arduinoCode], { type: "text/plain;charset=utf-8" });
    element.href = URL.createObjectURL(file);
    element.download = "SmartStreetLight.ino";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    addLog("Downloaded 'SmartStreetLight.ino' successfully!", "success");
  };

  // ----------------------------------------------------------------
  // AI Co-pilot Chat Submission
  // ----------------------------------------------------------------
  const handleSendChat = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || aiTyping) return;

    const userMsg = chatInput.trim();
    setChatInput("");
    setChatHistory((prev) => [...prev, { role: "user", text: userMsg }]);
    setAiTyping(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg,
          history: chatHistory.map((h) => ({ role: h.role, text: h.text }))
        })
      });

      const data = await response.json();
      if (response.ok) {
        setChatHistory((prev) => [...prev, { role: "assistant", text: data.text || "Sorry, I encountered an issue." }]);
      } else {
        setChatHistory((prev) => [
          ...prev,
          { role: "assistant", text: `Error: ${data.error || "કંઈક ભૂલ થઈ ગઈ છે. કૃપા કરીને ફરી પ્રયાસ કરો."}` }
        ]);
      }
    } catch (error: any) {
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: "સર્વર કનેક્શનમાં ક્ષતિ આવી છે. કૃપા કરીને તપાસો કે Gemini API કી યોગ્ય રીતે ગોઠવેલી છે કે નહિ." }
      ]);
    } finally {
      setAiTyping(false);
    }
  };

  // Calculate live average savings percentage
  const currentSavings = isNight
    ? (() => {
        const maxDraw = 30; // standard Watt
        let currentDraw = 0;
        currentDraw += leds.led1 === 255 ? 10 : 1.5;
        currentDraw += leds.led2 === 255 ? 10 : 1.5;
        currentDraw += leds.led3 === 255 ? 10 : 1.5;
        return Math.round(((maxDraw - currentDraw) / maxDraw) * 100);
      })()
    : 100;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased selection:bg-teal-500 selection:text-slate-950 flex flex-col">
      
      {/* ================= HEADER BRANDING ================= */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-teal-500/10 border border-teal-500/30 rounded-xl text-teal-400 shadow-lg shadow-teal-500/5">
              <Cpu className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2 py-0.5 bg-slate-800 rounded-full text-slate-400 border border-slate-700/50">
                  IoT & Embedded
                </span>
                <span className="text-xs font-bold px-2 py-0.5 bg-teal-900/40 text-teal-300 border border-teal-700/40 rounded-full flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-teal-400" /> Simulator v1.0
                </span>
              </div>
              <h1 className="text-lg font-bold text-slate-100 tracking-tight flex items-center gap-2">
                Smart Street Light System
              </h1>
              <p className="text-xs text-slate-400">
                IoT-Based Automated Road Illumination Solution
              </p>
            </div>
          </div>

          {/* Nav Links & Actions */}
          <div className="flex items-center gap-2 sm:gap-4 w-full sm:w-auto justify-center">
            <div className="bg-slate-950 p-1 rounded-lg border border-slate-800 flex items-center">
              <button
                onClick={() => setActiveTab("simulator")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                  activeTab === "simulator"
                    ? "bg-teal-500 text-slate-950 shadow-md shadow-teal-500/10 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Simulator & IoT Cloud
              </button>
              <button
                onClick={() => setActiveTab("code")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                  activeTab === "code"
                    ? "bg-teal-500 text-slate-950 shadow-md shadow-teal-500/10 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Arduino Sketch & Wiring
              </button>
              <button
                onClick={() => setActiveTab("ai")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                  activeTab === "ai"
                    ? "bg-teal-500 text-slate-950 shadow-md shadow-teal-500/10 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                AI Co-pilot Chat
              </button>
            </div>
          </div>

        </div>
      </header>

      {/* ================= PROJECT STATUS BANNER ================= */}
      <div className="bg-slate-900/30 border-b border-slate-900 py-2.5 px-4 text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-300">Project Type:</span>
            <span className="text-teal-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">IoT Simulation</span>
            <span className="text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">Arduino Uno</span>
            <span className="text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">LDR Sensor</span>
            <span className="text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">IR Motion Sensors</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-slate-500">
            <Clock className="w-3.5 h-3.5 text-teal-500/70" /> Live Virtual Environment
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col gap-6">

        {/* ================= TAB 1: INTERACTIVE SIMULATOR ================= */}
        {activeTab === "simulator" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* LEFT 2 COLS: SIMULATOR STAGE & DIAGRAM */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              
              {/* ENVIRONMENTAL CONTROL / HEAD UP DISPLAY */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4">
                
                <div className="flex-1">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      LDR Light Level (Ambient Sunlight)
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded font-mono ${isNight ? "bg-indigo-950 text-indigo-300 border border-indigo-800" : "bg-amber-950/50 text-amber-300 border border-amber-800/50"}`}>
                      {ldrValue} / 1023 ({isNight ? "NIGHT 🌙" : "DAY ☀️"})
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Sun className="w-4 h-4 text-amber-500" />
                    <input
                      type="range"
                      min="0"
                      max="1023"
                      value={ldrValue}
                      onChange={(e) => setLdrValue(parseInt(e.target.value))}
                      className="flex-1 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-teal-500"
                    />
                    <Moon className="w-4 h-4 text-indigo-400" />
                  </div>
                </div>

                <div className="h-px md:h-12 w-full md:w-px bg-slate-800" />

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block w-full md:w-auto mb-1 md:mb-0">
                    Simulation Traffic:
                  </span>
                  <button
                    onClick={() => spawnTraffic("car")}
                    className="flex items-center gap-1 bg-teal-500 hover:bg-teal-400 active:scale-95 text-slate-950 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  >
                    <Car className="w-3.5 h-3.5" />
                    + Vehicle 🚗
                  </button>
                  <button
                    onClick={() => spawnTraffic("pedestrian")}
                    className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border border-slate-700"
                  >
                    + Pedestrian 🚶
                  </button>
                  <button
                    onClick={clearTraffic}
                    className="bg-red-500/10 hover:bg-red-500/20 text-red-400 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-red-500/20 transition-all"
                    title="Clear Traffic"
                  >
                    Clear Road
                  </button>
                </div>

              </div>

              {/* 2D LIVE STREET LIGHT SIMULATION ROAD */}
              <div className={`relative h-80 rounded-3xl overflow-hidden border transition-all duration-700 shadow-xl ${
                isNight 
                  ? "bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 border-slate-800" 
                  : "bg-gradient-to-b from-sky-400 via-sky-300 to-slate-100 border-sky-300"
              }`}>
                
                {/* Celestial backgrounds */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  {isNight ? (
                    <>
                      {/* Starry particles */}
                      <div className="absolute top-4 left-10 w-1 h-1 bg-white/70 rounded-full animate-ping" />
                      <div className="absolute top-10 right-24 w-1.5 h-1.5 bg-white/40 rounded-full" />
                      <div className="absolute top-16 left-1/3 w-1 h-1 bg-white/60 rounded-full" />
                      <div className="absolute top-8 right-1/2 w-1.5 h-1.5 bg-white/80 rounded-full" />
                      {/* Big Moon */}
                      <motion.div 
                        initial={{ y: 60, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        className="absolute top-6 right-12 w-16 h-16 rounded-full bg-slate-200 shadow-[0_0_20px_rgba(226,232,240,0.5)] flex items-center justify-center overflow-hidden border border-slate-300"
                      >
                        <div className="absolute w-4 h-4 bg-slate-300 rounded-full top-2 left-3 opacity-60" />
                        <div className="absolute w-3 h-3 bg-slate-300 rounded-full bottom-4 right-3 opacity-60" />
                        <div className="absolute w-2 h-2 bg-slate-300 rounded-full bottom-2 left-6 opacity-60" />
                      </motion.div>
                    </>
                  ) : (
                    <>
                      {/* Radiant Sun */}
                      <motion.div 
                        initial={{ y: -60, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        className="absolute top-6 left-16 w-16 h-16 rounded-full bg-amber-400 shadow-[0_0_40px_rgba(251,191,36,0.6)]"
                      />
                      {/* Soft clouds */}
                      <div className="absolute top-10 right-1/4 w-24 h-6 bg-white/80 rounded-full blur-sm" />
                      <div className="absolute top-16 left-1/4 w-32 h-8 bg-white/70 rounded-full blur-md" />
                    </>
                  )}
                </div>

                {/* Roadway & Traffic Lanes */}
                <div className="absolute bottom-0 w-full h-24 bg-slate-800 border-t-4 border-slate-700 flex flex-col justify-center">
                  {/* Road Dashed Lines */}
                  <div className="w-full border-t border-dashed border-amber-400/60 h-0" />
                  
                  {/* Physical sensor triggers labels (under the road) */}
                  <div className="absolute inset-x-0 bottom-1.5 px-4 flex justify-between text-[10px] font-mono text-slate-400/80 uppercase tracking-widest pointer-events-none">
                    <span>Entry Zone</span>
                    <span className="text-teal-400/60">IR1 Sensor</span>
                    <span className="text-teal-400/60">IR2 Sensor</span>
                    <span className="text-teal-400/60">IR3 Sensor</span>
                    <span>Exit Zone</span>
                  </div>
                </div>

                {/* Street Light Poles, Cones, & IR Sensors */}
                <div className="absolute inset-0 flex justify-around items-end pb-20 pointer-events-none">
                  
                  {/* STREETLIGHT 1 (at position ~22%) */}
                  <div className="relative flex flex-col items-center">
                    {/* Lightcone */}
                    {isNight && (
                      <div 
                        className="absolute bottom-[-80px] w-48 h-44 rounded-t-full origin-top transition-all duration-500"
                        style={{
                          background: `radial-gradient(circle, rgba(251,191,36,${leds.led1 === 255 ? "0.45" : "0.15"}) 0%, rgba(251,191,36,0) 70%)`,
                        }}
                      />
                    )}
                    
                    {/* Lamp Head LED */}
                    <div className={`w-4 h-2 rounded-full absolute bottom-[108px] transition-all ${
                      leds.led1 > 0 
                        ? "bg-amber-300 shadow-[0_0_15px_#fcd34d]" 
                        : "bg-slate-600"
                    }`} />
                    
                    {/* Pole Structure */}
                    <div className="w-2.5 h-28 bg-gradient-to-r from-slate-400 to-slate-500 rounded-t" />
                    
                    {/* Virtual IR Sensor Marker on Pole base */}
                    <div className={`absolute bottom-[-15px] z-20 px-2 py-0.5 rounded text-[10px] font-bold font-mono transition-colors border ${
                      ir1Active 
                        ? "bg-red-500/90 text-white border-red-400 animate-pulse" 
                        : "bg-slate-900/90 text-slate-400 border-slate-700"
                    }`}>
                      IR1 (P8): {ir1Active ? "ACTIVE" : "IDLE"}
                    </div>
                  </div>

                  {/* STREETLIGHT 2 (at position ~52%) */}
                  <div className="relative flex flex-col items-center">
                    {/* Lightcone */}
                    {isNight && (
                      <div 
                        className="absolute bottom-[-80px] w-48 h-44 rounded-t-full origin-top transition-all duration-500"
                        style={{
                          background: `radial-gradient(circle, rgba(251,191,36,${leds.led2 === 255 ? "0.45" : "0.15"}) 0%, rgba(251,191,36,0) 70%)`,
                        }}
                      />
                    )}
                    
                    {/* Lamp Head LED */}
                    <div className={`w-4 h-2 rounded-full absolute bottom-[108px] transition-all ${
                      leds.led2 > 0 
                        ? "bg-amber-300 shadow-[0_0_15px_#fcd34d]" 
                        : "bg-slate-600"
                    }`} />
                    
                    {/* Pole Structure */}
                    <div className="w-2.5 h-28 bg-gradient-to-r from-slate-400 to-slate-500 rounded-t" />
                    
                    {/* Virtual IR Sensor Marker on Pole base */}
                    <div className={`absolute bottom-[-15px] z-20 px-2 py-0.5 rounded text-[10px] font-bold font-mono transition-colors border ${
                      ir2Active 
                        ? "bg-red-500/90 text-white border-red-400 animate-pulse" 
                        : "bg-slate-900/90 text-slate-400 border-slate-700"
                    }`}>
                      IR2 (P12): {ir2Active ? "ACTIVE" : "IDLE"}
                    </div>
                  </div>

                  {/* STREETLIGHT 3 (at position ~82%) */}
                  <div className="relative flex flex-col items-center">
                    {/* Lightcone */}
                    {isNight && (
                      <div 
                        className="absolute bottom-[-80px] w-48 h-44 rounded-t-full origin-top transition-all duration-500"
                        style={{
                          background: `radial-gradient(circle, rgba(251,191,36,${leds.led3 === 255 ? "0.45" : "0.15"}) 0%, rgba(251,191,36,0) 70%)`,
                        }}
                      />
                    )}
                    
                    {/* Lamp Head LED */}
                    <div className={`w-4 h-2 rounded-full absolute bottom-[108px] transition-all ${
                      leds.led3 > 0 
                        ? "bg-amber-300 shadow-[0_0_15px_#fcd34d]" 
                        : "bg-slate-600"
                    }`} />
                    
                    {/* Pole Structure */}
                    <div className="w-2.5 h-28 bg-gradient-to-r from-slate-400 to-slate-500 rounded-t" />
                    
                    {/* Virtual IR Sensor Marker on Pole base */}
                    <div className={`absolute bottom-[-15px] z-20 px-2 py-0.5 rounded text-[10px] font-bold font-mono transition-colors border ${
                      ir3Active 
                        ? "bg-red-500/90 text-white border-red-400 animate-pulse" 
                        : "bg-slate-900/90 text-slate-400 border-slate-700"
                    }`}>
                      IR3 (P13): {ir3Active ? "ACTIVE" : "IDLE"}
                    </div>
                  </div>

                </div>

                {/* Animated Traffic Render */}
                <div className="absolute bottom-4 left-0 right-0 h-14 pointer-events-none">
                  {traffic.map((entity) => (
                    <div
                      key={entity.id}
                      className="absolute transition-all duration-75"
                      style={{
                        left: `${entity.position}%`,
                        transform: "translateX(-50%)",
                      }}
                    >
                      {entity.type === "car" ? (
                        <div className="flex flex-col items-center">
                          {/* Animated Headlights */}
                          {isNight && (
                            <div className="absolute right-[-35px] top-3 w-16 h-8 bg-gradient-to-r from-yellow-100/40 to-transparent rounded-r-full blur-xs" />
                          )}
                          <span className="text-3xl drop-shadow-md">🚗</span>
                          <span className="text-[9px] bg-slate-950/80 text-teal-300 font-bold px-1 rounded font-mono border border-teal-500/20">
                            Vehicle
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <span className="text-3xl drop-shadow-md animate-bounce">🚶</span>
                          <span className="text-[9px] bg-slate-950/80 text-purple-300 font-bold px-1 rounded font-mono border border-purple-500/20">
                            Pedestrian
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Overlay details for LDR Sensor and system state */}
                <div className="absolute top-4 left-4 flex flex-col gap-1.5 pointer-events-none font-mono">
                  <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1 rounded-lg text-xs border border-slate-800 flex items-center gap-2 text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span>SYSTEM STATE: <b>{isNight ? "NIGHT (ACTIVE)" : "DAY (STANDBY)"}</b></span>
                  </div>
                  <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1 rounded-lg text-xs border border-slate-800 flex items-center gap-2 text-slate-300">
                    <Zap className="w-3.5 h-3.5 text-teal-400" />
                    <span>AVG ENERGY SAVING: <b className="text-teal-400">{currentSavings}%</b></span>
                  </div>
                </div>

              </div>

              {/* ARDUINO HARDWARE CIRCUIT LAYOUT VIRTUAL BOARD */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
                
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2 uppercase tracking-wide">
                      <Cpu className="w-4.5 h-4.5 text-teal-400" /> Virtual IoT Circuit Breadboard Layout
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Interactive hardware schema. Hover sensors or toggle switches below to force triggers.
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setAutoTraffic(!autoTraffic)}
                      className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                        autoTraffic 
                          ? "bg-teal-950/40 text-teal-300 border-teal-800" 
                          : "bg-slate-800 text-slate-400 border-slate-700"
                      }`}
                    >
                      {autoTraffic ? "● AUTO TRAFFIC ACTIVE" : "○ AUTO TRAFFIC IDLE"}
                    </button>
                  </div>
                </div>

                {/* Custom Styled Interactive Circuit Sandbox Map */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-950/80 border border-slate-800 p-4 rounded-xl">
                  
                  {/* LDR Module Card */}
                  <div className={`p-3 rounded-lg border transition-all ${
                    !isNight 
                      ? "bg-amber-950/10 border-amber-500/30 text-amber-300" 
                      : "bg-slate-900 border-slate-800 text-slate-400"
                  }`}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider font-mono">LDR Sensor</span>
                      <span className="text-[10px] bg-slate-800 px-1.5 rounded text-slate-400">Pin D7</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Sun className={`w-7 h-7 ${!isNight ? "text-amber-400 animate-spin" : "text-slate-600"}`} />
                      <div className="text-left">
                        <div className="text-xs font-bold text-slate-200">{isNight ? "Night Mode" : "Daylight Mode"}</div>
                        <div className="text-[10px]">Read: {ldrValue > 512 ? "HIGH (Dark)" : "LOW (Sun)"}</div>
                      </div>
                    </div>
                  </div>

                  {/* IR Sensor 1 Override */}
                  <button
                    onClick={() => setIr1Manual(!ir1Manual)}
                    className={`p-3 rounded-lg border transition-all text-left flex flex-col justify-between ${
                      ir1Active 
                        ? "bg-teal-950/20 border-teal-500/40 text-teal-300" 
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex justify-between items-center w-full mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider font-mono">IR Sensor 1</span>
                      <span className="text-[10px] bg-slate-800 px-1.5 rounded text-slate-400">Pin D8</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className={`w-3 h-3 rounded-full ${ir1Active ? "bg-red-500 animate-ping" : "bg-slate-700"}`} />
                      <span className="text-xs font-semibold text-slate-200">
                        {ir1Active ? "MOTION DETECTED" : "CLICK TO FORCE"}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-2">Streetlight 1: {leds.led1 === 255 ? "BRIGHT" : isNight ? "DIM" : "OFF"}</span>
                  </button>

                  {/* IR Sensor 2 Override */}
                  <button
                    onClick={() => setIr2Manual(!ir2Manual)}
                    className={`p-3 rounded-lg border transition-all text-left flex flex-col justify-between ${
                      ir2Active 
                        ? "bg-teal-950/20 border-teal-500/40 text-teal-300" 
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex justify-between items-center w-full mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider font-mono">IR Sensor 2</span>
                      <span className="text-[10px] bg-slate-800 px-1.5 rounded text-slate-400">Pin D12</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className={`w-3 h-3 rounded-full ${ir2Active ? "bg-red-500 animate-ping" : "bg-slate-700"}`} />
                      <span className="text-xs font-semibold text-slate-200">
                        {ir2Active ? "MOTION DETECTED" : "CLICK TO FORCE"}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-2">Streetlight 2: {leds.led2 === 255 ? "BRIGHT" : isNight ? "DIM" : "OFF"}</span>
                  </button>

                  {/* IR Sensor 3 Override */}
                  <button
                    onClick={() => setIr3Manual(!ir3Manual)}
                    className={`p-3 rounded-lg border transition-all text-left flex flex-col justify-between ${
                      ir3Active 
                        ? "bg-teal-950/20 border-teal-500/40 text-teal-300" 
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex justify-between items-center w-full mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider font-mono">IR Sensor 3</span>
                      <span className="text-[10px] bg-slate-800 px-1.5 rounded text-slate-400">Pin D13</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className={`w-3 h-3 rounded-full ${ir3Active ? "bg-red-500 animate-ping" : "bg-slate-700"}`} />
                      <span className="text-xs font-semibold text-slate-200">
                        {ir3Active ? "MOTION DETECTED" : "CLICK TO FORCE"}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-2">Streetlight 3: {leds.led3 === 255 ? "BRIGHT" : isNight ? "DIM" : "OFF"}</span>
                  </button>

                </div>

                {/* Pin Diagram Summary and wiring status */}
                <div className="text-[11px] font-mono grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-950 p-3 rounded-xl text-slate-400 border border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded">5V & GND</span>
                    <span>Connected to Arduino breadboard rails</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded">PWM Pins 3, 5, 6</span>
                    <span>LED drive outputs connected to lamps</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded">Digital Pins 7, 8, 12, 13</span>
                    <span>LDR and IR Sensors connected securely</span>
                  </div>
                </div>

              </div>

            </div>

            {/* RIGHT PANEL: POWER ANALYTICS & LOG CONSOLE */}
            <div className="flex flex-col gap-6">
              
              {/* TELEMETRY STATS BENTO CARDS */}
              <div className="grid grid-cols-2 gap-4">
                
                <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col gap-1">
                  <span className="text-xs text-slate-400 font-medium">Power Standard</span>
                  <div className="text-2xl font-bold font-mono text-slate-100">{isNight ? "30.0 W" : "0.0 W"}</div>
                  <p className="text-[10px] text-slate-500">100% continuous draw</p>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col gap-1">
                  <span className="text-xs text-slate-400 font-medium">Power IoT Smart</span>
                  <div className="text-2xl font-bold font-mono text-teal-400">
                    {isNight 
                      ? `${((leds.led1 === 255 ? 10 : 1.5) + (leds.led2 === 255 ? 10 : 1.5) + (leds.led3 === 255 ? 10 : 1.5)).toFixed(1)} W`
                      : "0.0 W"}
                  </div>
                  <p className="text-[10px] text-teal-500/80 font-semibold flex items-center gap-0.5">
                    <Zap className="w-3 h-3 text-teal-400" /> Save {currentSavings}% energy
                  </p>
                </div>

              </div>

              {/* ENERGY SAVINGS TELEMETRY CHART */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-teal-400" /> Live Power Analytics (Watts)
                  </h3>
                  <span className="text-[10px] bg-slate-950 px-2 py-0.5 border border-slate-800 rounded-full font-mono text-slate-500">
                    Interval 1.5s
                  </span>
                </div>

                <div className="h-44 w-full">
                  {history.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                      Establishing connection to IoT Cloud...
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={history} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                        <defs>
                          <linearGradient id="colorStandard" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorSmart" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25}/>
                            <stop offset="95%" stopColor="#14b8a6" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="time" stroke="#64748b" fontSize={9} />
                        <YAxis stroke="#64748b" fontSize={9} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '11px', color: '#f1f5f9' }}
                        />
                        <Area type="monotone" dataKey="standard" name="Std Setup (W)" stroke="#f43f5e" fillOpacity={1} fill="url(#colorStandard)" strokeWidth={1.5} />
                        <Area type="monotone" dataKey="smart" name="IoT Smart Setup (W)" stroke="#14b8a6" fillOpacity={1} fill="url(#colorSmart)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* SERIAL MONITOR LOG CONSOLE (HARDWARE TERMINAL LOGS) */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden flex flex-col flex-1 min-h-[220px]">
                
                <div className="bg-slate-950/80 border-b border-slate-800 px-4 py-2.5 flex justify-between items-center">
                  <div className="flex items-center gap-1.5 font-mono text-xs text-slate-300">
                    <Terminal className="w-4 h-4 text-teal-400" />
                    <span>Serial Monitor (9600 bps)</span>
                  </div>
                  <button
                    onClick={() => setLogs([])}
                    className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors uppercase font-mono tracking-wider"
                  >
                    Clear Output
                  </button>
                </div>

                <div className="p-3 bg-slate-950/40 flex-1 overflow-y-auto max-h-[250px] font-mono text-[10px] space-y-1.5">
                  {logs.length === 0 ? (
                    <div className="text-slate-600 italic">No output logged. Interact with the simulator or change sensors.</div>
                  ) : (
                    logs.map((log, i) => (
                      <div key={i} className="flex gap-2">
                        <span className="text-slate-600 select-none">[{log.timestamp}]</span>
                        <span className={
                          log.type === "success" 
                            ? "text-emerald-400" 
                            : log.type === "warn" 
                              ? "text-amber-400" 
                              : log.type === "error" 
                                ? "text-rose-400" 
                                : "text-slate-300"
                        }>
                          {log.message}
                        </span>
                      </div>
                    ))
                  )}
                  <div ref={logsEndRef} />
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ================= TAB 2: ARDUINO CODE & WIRING ================= */}
        {activeTab === "code" && (
          <div className="max-w-4xl mx-auto w-full flex flex-col gap-6">
            
            {/* CODE SKETCH */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-200 flex items-center gap-2">
                    <Code className="w-5 h-5 text-teal-400" /> Arduino IDE Sketch (.ino)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    This is the official code for your project. It compiles successfully in Arduino IDE for Uno, Nano, and ESP8266.
                  </p>
                </div>

                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    onClick={handleCopyCode}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-xs text-slate-200 border border-slate-700 rounded-lg font-semibold transition-all"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    {copiedCode ? "Copied!" : "Copy Code"}
                  </button>
                  <button
                    onClick={handleDownloadCode}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 bg-teal-500 hover:bg-teal-400 active:scale-95 text-xs text-slate-950 rounded-lg font-bold transition-all"
                  >
                    <Download className="w-4 h-4" />
                    Download .ino
                  </button>
                </div>
              </div>

              {/* CODE CONTAINER */}
              <div className="relative rounded-xl overflow-hidden border border-slate-800">
                <div className="absolute top-3 right-3 bg-slate-900 px-2 py-0.5 rounded text-[10px] font-mono text-slate-500 uppercase border border-slate-800">
                  C++ / Embedded
                </div>
                <pre className="bg-slate-950 p-4 overflow-x-auto text-[11px] sm:text-xs font-mono text-slate-300 leading-relaxed max-h-[420px]">
                  {arduinoCode}
                </pre>
              </div>
            </div>

            {/* DETAILED PIN CONNECTIONS GUIDE */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
                  🔌 Hardware Pin Connections Guide
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Connect these components to your physical Arduino Uno board as detailed below:
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-mono">
                      <th className="py-2.5 px-3">Hardware Component</th>
                      <th className="py-2.5 px-3">Arduino Pin</th>
                      <th className="py-2.5 px-3">Pin Type</th>
                      <th className="py-2.5 px-3">Description / Connect Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {pinConnections.map((pin, i) => (
                      <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-slate-100">{pin.component}</td>
                        <td className="py-2.5 px-3 font-mono text-teal-400 font-bold">{pin.arduinoPin}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            pin.type === "Input" 
                              ? "bg-amber-950/40 text-amber-300 border border-amber-800/40" 
                              : pin.type === "Output" 
                                ? "bg-purple-950/40 text-purple-300 border border-purple-800/40" 
                                : "bg-emerald-950/40 text-emerald-300 border border-emerald-800/40"
                          }`}>
                            {pin.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-400">{pin.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ================= TAB 3: AI VIVA CO-PILOT & TROUBLESHOOTING ================= */}
        {activeTab === "ai" && (
          <div className="max-w-4xl mx-auto w-full bg-slate-900/60 border border-slate-800 rounded-3xl overflow-hidden flex flex-col h-[550px]">
            
            {/* AI Top panel */}
            <div className="bg-slate-950/80 border-b border-slate-800 p-4 flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-teal-500/10 rounded-lg border border-teal-500/20 text-teal-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    IoT AI Co-pilot Chat Assistant
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Ask about Arduino circuit wiring, Viva Exam questions (Meqs), IoT code modifications, or GitHub repository configurations!
                  </p>
                </div>
              </div>
              <button
                onClick={() => setChatHistory([
                  {
                    role: "assistant",
                    text: "Hello! I am your Smart Street Light AI Co-pilot. 🌟\n\nFeel free to ask me any questions about your project's GitHub upload, circuit wiring, or Arduino code! I'm here to help you."
                  }
                ])}
                className="text-[10px] font-mono text-slate-500 hover:text-slate-300 border border-slate-850 px-2 py-1 rounded transition-colors"
              >
                Reset Chat
              </button>
            </div>

            {/* Chat Log History */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chatHistory.map((msg, index) => (
                <div
                  key={index}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed border ${
                      msg.role === "user"
                        ? "bg-teal-500 text-slate-950 border-teal-400 font-semibold rounded-tr-none shadow-md shadow-teal-500/5"
                        : "bg-slate-950 text-slate-200 border-slate-850 rounded-tl-none whitespace-pre-wrap"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-60">
                      {msg.role === "user" ? "You" : "Co-pilot AI ✨"}
                    </div>
                    {msg.text}
                  </div>
                </div>
              ))}
              {aiTyping && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl p-4 text-xs bg-slate-950 text-slate-400 border border-slate-850 rounded-tl-none flex items-center gap-2 font-mono">
                    <span className="w-2 h-2 rounded-full bg-teal-400 animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-2 h-2 rounded-full bg-teal-400 animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-2 h-2 rounded-full bg-teal-400 animate-bounce" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Suggestions Row */}
            <div className="px-4 py-2 bg-slate-950/20 border-t border-slate-850 overflow-x-auto flex gap-2 scrollbar-none">
              <button
                onClick={() => setChatInput("How does the LDR control the lights?")}
                className="whitespace-nowrap text-[10px] bg-slate-950 border border-slate-850 hover:border-slate-700 text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-full transition-colors font-mono"
              >
                LDR Control 🌓
              </button>
              <button
                onClick={() => setChatInput("How do I wire the LDR and IR Sensors on Arduino?")}
                className="whitespace-nowrap text-[10px] bg-slate-950 border border-slate-850 hover:border-slate-700 text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-full transition-colors font-mono"
              >
                Circuit Wiring Guide 🔌
              </button>
              <button
                onClick={() => setChatInput("What are some common Viva questions for this project?")}
                className="whitespace-nowrap text-[10px] bg-slate-950 border border-slate-850 hover:border-slate-700 text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-full transition-colors font-mono"
              >
                Viva Questions ❓
              </button>
              <button
                onClick={() => setChatInput("Explain the code working logic")}
                className="whitespace-nowrap text-[10px] bg-slate-950 border border-slate-850 hover:border-slate-700 text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-full transition-colors font-mono"
              >
                Explain Code Logic 💻
              </button>
            </div>

            {/* Chat Input form */}
            <form onSubmit={handleSendChat} className="p-3 bg-slate-950/80 border-t border-slate-800 flex gap-2">
              <input
                type="text"
                placeholder="Ask your question here (e.g. How does the LDR work?)..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={aiTyping}
                className="flex-1 bg-slate-900 border border-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 outline-none rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 transition-all disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || aiTyping}
                className="p-2.5 bg-teal-500 hover:bg-teal-400 active:scale-95 text-slate-950 rounded-xl transition-all disabled:opacity-40 disabled:scale-100 flex items-center justify-center shadow-lg shadow-teal-500/10"
              >
                <Send className="w-4.5 h-4.5" />
              </button>
            </form>

          </div>
        )}

      </main>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-xs text-slate-500 text-center">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p>© 2026 Smart Street Light System. Open source simulator under MIT license.</p>
          <div className="flex gap-4">
            <span className="hover:text-slate-400 font-semibold cursor-default">Smart IoT Solutions</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
