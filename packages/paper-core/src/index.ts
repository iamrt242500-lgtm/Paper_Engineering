export interface CoreHealth {
  packageName: string;
  ok: boolean;
}

export function createCoreHealth(packageName = "@paper/paper-core"): CoreHealth {
  return {
    packageName,
    ok: true
  };
}

export * from "./graph/types";
export * from "./graph/graphStore";
export * from "./state/types";
export * from "./state/stateStore";
