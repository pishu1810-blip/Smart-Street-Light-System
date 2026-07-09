export type TrafficType = 'car' | 'pedestrian';

export interface TrafficItem {
  id: string;
  type: TrafficType;
  position: number; // 0 to 100 percentage of road length
  speed: number;
}

export interface SensorState {
  ldrValue: number; // 0 (brightest sunlight) to 1023 (complete darkness)
  isNight: boolean;
  ir1Active: boolean;
  ir2Active: boolean;
  ir3Active: boolean;
}

export interface LEDState {
  led1: number; // PWM value 0 - 255
  led2: number; // PWM value 0 - 255
  led3: number; // PWM value 0 - 255
}

export interface MetricHistory {
  time: string;
  standard: number; // Power in Watts if standard continuous system
  smart: number;    // Power in Watts with our smart system
  savings: number;  // Savings percentage
}

export interface LogEntry {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warn' | 'error';
}

export interface PinConnection {
  component: string;
  arduinoPin: string;
  type: 'Input' | 'Output' | 'Power';
  description: string;
}
