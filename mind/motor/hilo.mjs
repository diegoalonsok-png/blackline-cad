/* El modelo trabaja en su propio hilo: la página sigue respondiendo mientras piensa. */
import {WebWorkerMLCEngineHandler} from './web-llm.mjs?v=1';
const h=new WebWorkerMLCEngineHandler();self.onmessage=m=>h.onmessage(m);
