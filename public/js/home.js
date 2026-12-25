import { parol, streetLights, village } from './art.js';
import { createFx } from './fx.js';
document.getElementById('backdrop').innerHTML = `<div class="lightrow">${streetLights().repeat(Math.ceil(Math.max(innerWidth, screen.width) / 440) + 1)}</div>` + village();
document.getElementById('parol').innerHTML = parol();
createFx(document.getElementById('fx'), matchMedia('(prefers-reduced-motion: reduce)').matches);
