const { getDMMF } = require("@prisma/internals");
const { dmmfToTypes, externalToInternalDmmf } = require("@prisma/client/generator-build");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

async function main() {
  const schema = fs.readFileSync("prisma/schema.prisma", "utf8");
  const dmmf = await getDMMF({ datamodel: schema });
  const internal = externalToInternalDmmf(dmmf);
  const types = dmmfToTypes(internal);

  const outDir = path.resolve("node_modules/.prisma/client");
  fs.mkdirSync(outDir, { recursive: true });

  // Write index.d.ts with generated types
  fs.writeFileSync(path.join(outDir, "index.d.ts"), types);
  fs.writeFileSync(path.join(outDir, "default.d.ts"), types);

  const config = {
    generator: {
      config: { engineType: "library" },
      name: "client",
      provider: { fromEnvVar: null, value: "prisma-client-js" },
    },
    relativeEnvPaths: { rootEnvPath: null, schemaEnvPath: "../../../.env" },
    relativePath: "../../../prisma",
    clientVersion: "6.10.1",
    engineVersion: "9b628578b3b7cae625e8c927178f15a170e74a9c",
    datasourceNames: ["db"],
    activeProvider: "sqlite",
    inlineDatasources: {
      db: { url: { fromEnvVar: null, value: "file:./dev.db" } },
    },
    inlineSchema: Buffer.from(schema).toString("base64"),
    inlineSchemaHash: crypto.createHash("sha256").update(schema).digest("hex"),
  };

  const runtimeCode = `
"use strict";
const { getPrismaClient, Prisma: PrismaNamespace } = require("@prisma/client/runtime/library");
const path = require("path");

const config = ${JSON.stringify(config, null, 2)};
config.dirname = __dirname;
config.runtimeDataModel = ${JSON.stringify(internal.datamodel)};

const PrismaClient = getPrismaClient(config);

const Prisma = Object.assign({}, PrismaNamespace || {}, {
  ModelName: { User: "User", Project: "Project" },
  dmmf: ${JSON.stringify(internal)},
});

exports.PrismaClient = PrismaClient;
exports.Prisma = Prisma;
exports.default = { PrismaClient, Prisma };
`;

  fs.writeFileSync(path.join(outDir, "default.js"), runtimeCode);
  fs.writeFileSync(path.join(outDir, "index.js"), runtimeCode);

  console.log("Generated Prisma client files in", outDir);
  console.log("Types size:", types.length, "bytes");
}

main().catch((e) => {
  console.error("Error:", e);
  process.exit(1);
});
