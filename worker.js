import luckyHall from './functions/projects/lucky-hall-bingo/[[path]].js';
import { onRequest as record } from './functions/api/lab-events.js';
import { onRequest as report } from './functions/studio/stats.js';

export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/lab-events') return record({ request, env });
    if (path === '/studio/stats') return report({ request, env });
    return luckyHall.fetch(request, env);
  }
};
