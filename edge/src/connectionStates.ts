export interface ConnectionState {
  readonly name: string;
  onPublishSuccess(): ConnectionState;
  onPublishFailure(): ConnectionState;
  onReplayFinished(): ConnectionState;
}

export class OnlineState implements ConnectionState {
  readonly name = "online";
  onPublishSuccess(): ConnectionState {
    return this;
  }
  onPublishFailure(): ConnectionState {
    return new OfflineState();
  }
  onReplayFinished(): ConnectionState {
    return this;
  }
}

export class OfflineState implements ConnectionState {
  readonly name = "offline";
  onPublishSuccess(): ConnectionState {
    return new ReplayingState();
  }
  onPublishFailure(): ConnectionState {
    return this;
  }
  onReplayFinished(): ConnectionState {
    throw new Error("cannot finish replay while offline");
  }
}

export class ReplayingState implements ConnectionState {
  readonly name = "replaying";
  onPublishSuccess(): ConnectionState {
    return this;
  }
  onPublishFailure(): ConnectionState {
    return new OfflineState();
  }
  onReplayFinished(): ConnectionState {
    return new OnlineState();
  }
}
