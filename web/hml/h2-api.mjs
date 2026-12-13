// Restricted read-only HML entry. The document Workers are not imported.
import {handleH2} from "./next/h2.mjs";
export default {fetch(request,env){return handleH2(request,env,fetch);}};
