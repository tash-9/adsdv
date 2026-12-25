export interface AlertState {
  readonly name: string;
  acknowledge(): AlertState;
  resolve(): AlertState;
}

export class RaisedState implements AlertState {
  readonly name = "raised";
  acknowledge(): AlertState {
    return new AcknowledgedState();
  }
  resolve(): AlertState {
    throw new Error("acknowledge the alert before resolving it");
  }
}

export class AcknowledgedState implements AlertState {
  readonly name = "acknowledged";
  acknowledge(): AlertState {
    throw new Error("alert is already acknowledged");
  }
  resolve(): AlertState {
    return new ResolvedState();
  }
}

export class ResolvedState implements AlertState {
  readonly name = "resolved";
  acknowledge(): AlertState {
    throw new Error("cannot acknowledge a resolved alert");
  }
  resolve(): AlertState {
    throw new Error("alert is already resolved");
  }
}

export function stateFor(status: string): AlertState {
  if (status === "raised") return new RaisedState();
  if (status === "acknowledged") return new AcknowledgedState();
  if (status === "resolved") return new ResolvedState();
  throw new Error(`unknown alert status: ${status}`);
}
