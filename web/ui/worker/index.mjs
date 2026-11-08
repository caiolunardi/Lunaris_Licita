// Entry point do laboratório F0/F1: as rotas da F1 só funcionam em D1 local
// com flag explicitamente injetada nos testes. Sem integração remota E5/E6.
import { createF1Handler } from "./f1-identity.mjs";
export default { fetch: createF1Handler() };
