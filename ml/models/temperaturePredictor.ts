export interface TemperaturePredictor {
  readonly name: string;
  predictNext15Min(temperatures: number[]): number;
}
