import { ReadingBuffer, SensorPayload } from "./buffer/readingBuffer";
import { ConnectionState, OnlineState } from "./connectionStates";
import { Publisher } from "./mqttClient";

export class EdgeService {
  state: ConnectionState = new OnlineState();

  constructor(
    readonly buffer: ReadingBuffer,
    readonly publisher: Publisher,
    readonly topic: string,
  ) {}

  handleReading(reading: SensorPayload): boolean {
    this.buffer.save(reading);
    return this.trySend(reading);
  }

  replayPending(limit = 100): number {
    let sent = 0;
    for (const reading of this.buffer.pending(limit)) {
      if (this.trySend(reading)) sent += 1;
      else break;
    }
    if (this.buffer.pendingCount() === 0) {
      this.state = this.state.onReplayFinished();
    }
    return sent;
  }

  private trySend(reading: SensorPayload): boolean {
    const ok = this.publisher.publish(this.topic, reading as unknown as Record<string, unknown>);
    if (ok) {
      this.buffer.markSent(reading.reading_id);
      this.state = this.state.onPublishSuccess();
      return true;
    }
    this.state = this.state.onPublishFailure();
    return false;
  }
}
