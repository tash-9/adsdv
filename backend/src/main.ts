import { buildContainer } from "./composition/container";

const container = buildContainer();
container.app.listen(container.config.port, "127.0.0.1", () => {
  console.log(`cooling API listening on http://127.0.0.1:${container.config.port}`);
});
