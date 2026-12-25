import { LinearRegressionPredictor } from "./linearRegressionPredictor";
import { TemperaturePredictor } from "./temperaturePredictor";

export class RandomForestPredictor implements TemperaturePredictor {
  readonly name = "forest";

  predictNext15Min(temperatures: number[]): number {
    const values = [...temperatures];
    if (values.length < 3) {
      return new LinearRegressionPredictor().predictNext15Min(values);
    }
    const windows = [0, 1, 2]
      .filter((start) => start < values.length - 1)
      .map((start) => values.slice(start));
    const forecasts = windows.map((window) =>
      new LinearRegressionPredictor().predictNext15Min(window),
    );
    const average = forecasts.reduce((sum, value) => sum + value, 0) / forecasts.length;
    return Math.round(average * 100) / 100;
  }
}
