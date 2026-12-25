import { Report } from "../../domain/models";

export class ReportBuilder {
  private title = "Data Center Cooling Report";
  private periodStart: Date | null = null;
  private periodEnd: Date | null = null;
  private charts: string[] = [];
  private summary = "";
  private fmt = "json";
  private body: Record<string, unknown> = {};

  setPeriod(start: Date, end: Date): this {
    this.periodStart = start;
    this.periodEnd = end;
    return this;
  }

  addChart(kind: string): this {
    this.charts.push(kind);
    return this;
  }

  addSummary(summary: string): this {
    this.summary = summary;
    return this;
  }

  setFormat(fmt: string): this {
    if (fmt !== "json" && fmt !== "text") throw new Error("format must be json or text");
    this.fmt = fmt;
    return this;
  }

  setBody(body: Record<string, unknown>): this {
    this.body = body;
    return this;
  }

  build(): Report {
    if (!this.periodStart || !this.periodEnd) throw new Error("report period is required");
    if (this.periodEnd < this.periodStart) throw new Error("period_end must be after period_start");
    if (!this.summary) throw new Error("report summary is required");
    return {
      title: this.title,
      periodStart: this.periodStart,
      periodEnd: this.periodEnd,
      charts: [...this.charts],
      summary: this.summary,
      fmt: this.fmt,
      generatedAt: new Date(),
      body: { ...this.body },
    };
  }
}
