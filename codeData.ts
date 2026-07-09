import { PinConnection } from "./types";

export const arduinoCode = `// ==========================================
// Smart Street Light System (Arduino Sketch)
// ==========================================

// PWM Output LED Pins
int LED1 = 3;
int LED2 = 5;
int LED3 = 6;

// Digital Input IR Motion Sensors
int IR1 = 8;
int IR2 = 12;
int IR3 = 13;

// Digital Input LDR Light Sensor
int LDR = 7;

// LDR sensor behavior config (depends on your module)
bool isDarkActiveLow = false;

void setup() {
  // Initialize LED pins as Output
  pinMode(LED1, OUTPUT);
  pinMode(LED2, OUTPUT);
  pinMode(LED3, OUTPUT);

  // Initialize Sensors as Input
  pinMode(IR1, INPUT);
  pinMode(IR2, INPUT);
  pinMode(IR3, INPUT);
  pinMode(LDR, INPUT);

  // Begin Serial Communication for IoT Monitoring
  Serial.begin(9600);
  Serial.println("--- Smart Street Light System Initialized ---");
}

void loop() {
  // Read ambient light status (LDR)
  int ldrValue = digitalRead(LDR);
  
  // Determine if it is night based on active state configuration
  bool isNight = isDarkActiveLow ? (ldrValue == LOW) : (ldrValue == HIGH);

  if (!isNight) {
    // ☀️ DAYTIME: Keep all street lights turned OFF
    analogWrite(LED1, 0);
    analogWrite(LED2, 0);
    analogWrite(LED3, 0);
    
    Serial.println("DAYTIME Mode: Ambient sunlight is sufficient. All lights OFF (0% Power).");
  } 
  else {
    // 🌙 NIGHTTIME: Activate Smart Motion-based Power Allocation
    
    // Read motion sensor active-low triggers (PIR/IR typically trigger LOW on movement)
    bool motion1 = (digitalRead(IR1) == LOW);
    bool motion2 = (digitalRead(IR2) == LOW);
    bool motion3 = (digitalRead(IR3) == LOW);

    // If motion detected -> Bright Light (255 PWM), No motion -> Dim Light (40 PWM)
    int brightness1 = motion1 ? 255 : 40;
    int brightness2 = motion2 ? 255 : 40;
    int brightness3 = motion3 ? 255 : 40;

    analogWrite(LED1, brightness1);
    analogWrite(LED2, brightness2);
    analogWrite(LED3, brightness3);

    // IoT Cloud Status print
    Serial.print("NIGHTTIME Mode: Active | ");
    Serial.print("LED1 (IR1): "); Serial.print(motion1 ? "BRIGHT (255)" : "DIM (40)");
    Serial.print(" | LED2 (IR2): "); Serial.print(motion2 ? "BRIGHT (255)" : "DIM (40)");
    Serial.print(" | LED3 (IR3): "); Serial.println(motion3 ? "BRIGHT (255)" : "DIM (40)");
  }

  // Sample reading every 100 milliseconds
  delay(100);
}`;

export const pinConnections: PinConnection[] = [
  { component: "Arduino Uno VCC", arduinoPin: "5V", type: "Power", description: "VCC power supply rail on breadboard" },
  { component: "Arduino Uno GND", arduinoPin: "GND", type: "Power", description: "Ground rail reference on breadboard" },
  { component: "LDR Sensor Module", arduinoPin: "Pin 7", type: "Input", description: "Reads ambient light intensity (HIGH = Dark, LOW = Day)" },
  { component: "IR Sensor 1 (Motion 1)", arduinoPin: "Pin 8", type: "Input", description: "Triggers on motion of vehicles approaching Streetlight 1" },
  { component: "IR Sensor 2 (Motion 2)", arduinoPin: "Pin 12", type: "Input", description: "Triggers on motion of vehicles approaching Streetlight 2" },
  { component: "IR Sensor 3 (Motion 3)", arduinoPin: "Pin 13", type: "Input", description: "Triggers on motion of vehicles approaching Streetlight 3" },
  { component: "Street Light 1 LED", arduinoPin: "Pin 3 (PWM)", type: "Output", description: "PWM output pin to control LED1 brightness smoothly" },
  { component: "Street Light 2 LED", arduinoPin: "Pin 5 (PWM)", type: "Output", description: "PWM output pin to control LED2 brightness smoothly" },
  { component: "Street Light 3 LED", arduinoPin: "Pin 6 (PWM)", type: "Output", description: "PWM output pin to control LED3 brightness smoothly" },
];
