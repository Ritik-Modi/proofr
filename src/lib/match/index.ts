// Matching (PLAN.md section 7): weighted, explainable features, evidence pairs
// and template reasons. Everything here is pure; the database side is in
// src/lib/people/store.ts.
export { WEIGHTS, FEATURES, MAX_SCORE, type Feature } from "./weights";
export { SCORERS, scoreStack, scoreSector, scoreEducation, scoreCompany, scoreLocation, scoreStage, scoreRole } from "./features";
export { TEMPLATES, TYPE_PRIORITY, buildReason, fallbackReason, pickTop, sortEvidence } from "./reasons";
export { prepareFacts, rankCandidates, scoreCandidate } from "./rank";
export { cityName, sectorName, skillName, stageName, collegeCity } from "./labels";
export * from "./types";
