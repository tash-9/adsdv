import { LinearRegressionPredictor } from "../models/linearRegressionPredictor";
import { RandomForestPredictor } from "../models/randomForestPredictor";
import { TemperaturePredictor } from "../models/temperaturePredictor";
import { TimedPredictionModel } from "../models/timedPredictionModel";

export abstract class PredictionService {
  private readonly predictor: TimedPredictionModel;

  constructor() {
    this.predictor = new TimedPredictionModel(this.createPredictor());
  }

  abstract createPredictor(): TemperaturePredictor;

  get modelName(): string {
    return this.predictor.name;
  }

  get lastDurationMs(): number {
    return this.predictor.lastDurationMs;
  }

  get withinBudget(): boolean {
    return this.predictor.withinBudget;
  }

  forecast(temperatures: number[]): number {
    return this.predictor.predictNext15Min(temperatures);
  }
}

export class LinearRegressionPredictionService extends PredictionService {
  createPredictor(): TemperaturePredictor {
    return new LinearRegressionPredictor();
  }
}

export class RandomForestPredictionService extends PredictionService {
  createPredictor(): TemperaturePredictor {
    return new RandomForestPredictor();
  }
}

export function creatorFromConfig(modelName: string): PredictionService {
  if (modelName === "forest") {
    return new RandomForestPredictionService();
  }
  return new LinearRegressionPredictionService();
}
