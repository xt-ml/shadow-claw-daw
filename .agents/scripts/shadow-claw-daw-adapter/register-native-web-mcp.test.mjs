import test from "node:test";
import assert from "node:assert/strict";
import { registerNativeWebMcp } from "./register-native-web-mcp.js";
import { withGlobals } from "../../../test/helpers/engine-test-helpers.mjs";

test("adapter: registerNativeWebMcp registers tools and executes dispatch callback", async () => {
  const registered = [];
  await withGlobals(
    {
      document: {
        modelContext: {
          registerTool: (tool) => {
            registered.push(tool);
            return Promise.resolve();
          },
        },
      },
    },
    async () => {
      await registerNativeWebMcp();
      assert.ok(registered.length >= 50);
      const statusTool = registered.find((t) => t.name === "scdaw_get_status");
      const res = await statusTool.execute({});
      assert.ok(res);
    },
  );
});
