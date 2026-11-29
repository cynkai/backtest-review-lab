import collector from "./worker.mjs";
import { dashboard } from "./dashboard.mjs";

export default {
  fetch(request, env) {
    return new URL(request.url).pathname === "/" ? dashboard(request) : collector.fetch(request, env);
  }
};
