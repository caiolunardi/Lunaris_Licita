// R160 — núcleo PNCP (determinístico, sem IA). Ponto de entrada único para R161+ (radar),
// R162 (importação) e R164 (extensão). Nenhuma rota pública é exposta nesta etapa.
export * from "./errors.mjs";
export * from "./endpoints.mjs";
export {createPncpClient,PNCP_LIMITS} from "./client.mjs";
export * from "./normalize.mjs";
export * from "./terms.mjs";
export * from "./search.mjs";
export {createD1PncpCache,createMemoryPncpCache,CACHE_LIMITS} from "./cache.mjs";
export {fetchContract,contractDetail,findRecent,confirmCandidate,fetchItems,CONTRACT_LIMITS} from "./service.mjs";
export * from "./radar.mjs";
