import { TemperaturePredictor } from "./temperaturePredictor";

export class LinearRegressionPredictor implements TemperaturePredictor {
  readonly name = "linear";

  predictNext15Min(temperatures: number[]): number {
    const values = [...temperatures];
    if (values.length === 0) return 0;
    if (values.length === 1) return round2(values[0]);

    const n = values.length;
    const xs = values.map((_, index) => index);
    const meanX = xs.reduce((sum, x) => sum + x, 0) / n;
    const meanY = values.reduce((sum, y) => sum + y, 0) / n;
    const denom = xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0) || 1;
    const slope =
      xs.reduce((sum, x, index) => sum + (x - meanX) * (values[index] - meanY), 0) / denom;
    const intercept = meanY - slope * meanX;
    // Readings arrive every 10 seconds, so 15 minutes is 90 steps ahead.
    let forecast = intercept + slope * (n - 1 + 90);
    const last = values[n - 1];
    forecast = Math.max(last - 4, Math.min(last + 4, forecast));
    forecast = Math.max(0, Math.min(80, forecast));
    return round2(forecast);
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
