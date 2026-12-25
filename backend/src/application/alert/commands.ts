import { ThresholdRepository } from "../../data_access/interfaces";
import { Thresholds } from "../../domain/models";

export interface Command {
  execute(): void;
  undo(): void;
}

export class UpdateThresholdCommand implements Command {
  private previous: Thresholds | null = null;

  constructor(
    private readonly thresholds: ThresholdRepository,
    private readonly next: Thresholds,
  ) {}

  execute(): void {
    this.previous = this.thresholds.get();
    this.thresholds.save(this.next);
  }

  undo(): void {
    if (!this.previous) throw new Error("command has not been executed");
    this.thresholds.save(this.previous);
  }
}

export class CommandInvoker {
  private readonly history: Command[] = [];
  readonly audit: string[] = [];

  run(command: Command): void {
    command.execute();
    this.history.push(command);
    this.audit.push("threshold-update");
  }

  undoLast(): void {
    const command = this.history.pop();
    if (!command) throw new Error("nothing to undo");
    command.undo();
    this.audit.push("threshold-undo");
  }
}
