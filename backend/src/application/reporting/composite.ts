export interface ReportNode {
  summarize(): string;
  itemCount(): number;
}

export class ReportLeaf implements ReportNode {
  constructor(
    readonly label: string,
    readonly value: string,
  ) {}

  summarize(): string {
    return `${this.label}: ${this.value}`;
  }

  itemCount(): number {
    return 1;
  }
}

export class ReportGroup implements ReportNode {
  private readonly children: ReportNode[] = [];

  constructor(readonly label: string) {}

  add(node: ReportNode): this {
    this.children.push(node);
    return this;
  }

  summarize(): string {
    return `${this.label} [${this.children.map((child) => child.summarize()).join("; ")}]`;
  }

  itemCount(): number {
    return this.children.reduce((sum, child) => sum + child.itemCount(), 0);
  }
}

export function temperatureTree(values: number[]): ReportGroup {
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  const avg = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  return new ReportGroup("temperature")
    .add(new ReportLeaf("min_c", min.toFixed(2)))
    .add(new ReportLeaf("max_c", max.toFixed(2)))
    .add(new ReportLeaf("avg_c", avg.toFixed(2)));
}
