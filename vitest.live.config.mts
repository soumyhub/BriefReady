import { mergeConfig } from "vitest/config";
import base from "./vitest.config.mts";
const config = mergeConfig(base, {});
config.test!.include = ["tests/live/*.live.ts"];
export default config;
