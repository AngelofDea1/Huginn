import { rootNodeFromAnchor } from "@codama/nodes-from-anchor";
import { renderVisitor } from "@codama/renderers-js";
import { createFromRoot } from "codama";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const idlPath = resolve("target/idl/huginn.json");
if (!existsSync(idlPath)) {
  throw new Error("Run `npm run build:program` before generating the Huginn client.");
}

const idl = JSON.parse(readFileSync(idlPath, "utf8"));
const codama = createFromRoot(rootNodeFromAnchor(idl));

await codama.accept(
  renderVisitor(resolve("packages/chain-client"), {
    deleteFolderBeforeRendering: true,
    dependencyVersions: {
      "@solana/kit": "^8.6.0",
      "@solana/program-client-core": "^8.6.0",
    },
    formatCode: true,
    generatedFolder: "src/generated",
  }),
);
