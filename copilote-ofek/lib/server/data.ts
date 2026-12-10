import "server-only";
import fs from "fs";
import path from "path";
import type { Claim, Client, FormDef, Policy, Scenario } from "@/lib/types";

const DATA = path.join(process.cwd(), "data");
const readJson = <T,>(p: string): T => JSON.parse(fs.readFileSync(path.join(DATA, p), "utf8")) as T;

export const clients = readJson<Client[]>("mock/clients.json");
export const policies = readJson<Policy[]>("mock/policies.json");
export const claims = readJson<Claim[]>("mock/claims.json");
export const forms = readJson<FormDef[]>("mock/forms.json");

export function loadScenarios(): Scenario[] {
  const dir = path.join(DATA, "scenarios");
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => readJson<Scenario>(`scenarios/${f}`));
}

/** Guide complet + carte de la plateforme, en un seul bloc stable (pour le prompt caching). */
let guideCache: string | null = null;
export function loadGuide(): string {
  if (guideCache) return guideCache;
  const dir = path.join(DATA, "guide");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).sort();
  guideCache = files
    .map((f) => `<document name="${f}">\n${fs.readFileSync(path.join(dir, f), "utf8").trim()}\n</document>`)
    .join("\n\n");
  return guideCache;
}
