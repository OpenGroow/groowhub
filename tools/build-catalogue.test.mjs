import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCatalogue, slugOf } from "./build-catalogue.mjs";

const sha256 = (bytes) => `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
const PLACEHOLDER = `sha256:${"0".repeat(64)}`;
const COMMIT = "c".repeat(40);
const PICTURE = Buffer.from("picture");

const agent = (over = {}) => ({
  type: "agent",
  id: "@opengroow/studio",
  version: "1.0.0",
  name: "Studio Agent",
  description: "Writes posts",
  category: "marketing",
  image: { path: "profiles/agent.webp", sha256: sha256(PICTURE) },
  missionTypes: [{ type: "write_post", label: "Write post", kind: "creative", contentType: "image" }],
  dependencies: { mcpServers: ["writer"], httpServers: [], skills: [], plugins: [] },
  prerequisites: { tools: [], programs: [] },
  requirements: [],
  recipes: [
    {
      id: "freeform",
      missionType: "write_post",
      name: "Freeform",
      description: "Anything",
      image: null,
      instructions: "Write a post",
      constraints: [],
      parameters: null,
      path: "recipes/write_post/freeform.yml",
    },
  ],
  ...over,
});

/** A hub whose releases are served from memory: the archive of a package is its description. */
function hub({ templates = [], publishers = [], analytics = [], picture = PICTURE }) {
  const root = mkdtempSync(join(tmpdir(), "hub-"));
  const archives = new Map();
  const index = (file, packages) => {
    const entries = packages.map(({ described, tag, digest }) => {
      const bytes = Buffer.from(JSON.stringify(described));
      const asset = `${tag.replace("@", "-")}.tgz`;
      archives.set(`https://github.com/OpenGroow/groowhub/releases/download/${tag}/${asset}`, bytes);
      return { id: described.id, repository: "OpenGroow/groowhub", tag, asset, digest: digest ?? sha256(bytes), verification: "official" };
    });
    writeFileSync(join(root, file), JSON.stringify({ schemaVersion: 1, packages: entries }));
  };
  index("index.json", templates);
  index("publishers.json", publishers);
  index("analytics.json", analytics);
  const io = {
    download: async (url) => (url.startsWith("https://raw.") ? picture : archives.get(url)),
    describe: async (bytes) => JSON.parse(bytes.toString()),
    resolveCommit: async () => COMMIT,
  };
  return { root, io };
}

const studio = (over = {}) => ({ described: agent(over.described), tag: "studio@1.0.0", digest: over.digest });
const build = ({ root, io }) => buildCatalogue(root, io);

describe("buildCatalogue", () => {
  it("lists a released Agent with its Recipes, images at the commit of the tag", async () => {
    const catalogue = await build(hub({ templates: [studio()] }));
    expect(catalogue.agents[0]).toMatchObject({
      slug: "studio",
      image: `https://raw.githubusercontent.com/OpenGroow/groowhub/${COMMIT}/packages/studio/profiles/agent.webp`,
      sourceUrl: "https://github.com/OpenGroow/groowhub/tree/studio@1.0.0/packages/studio",
      recipes: ["studio/write_post/freeform"],
      dependencies: [{ kind: "MCP server", name: "writer" }],
    });
    expect(catalogue.recipes[0]).toMatchObject({
      slug: "studio/write_post/freeform",
      agent: "studio",
      missionTypeLabel: "Write post",
      fileUrl: "https://github.com/OpenGroow/groowhub/blob/studio@1.0.0/packages/studio/recipes/write_post/freeform.yml",
    });
    expect(catalogue.recipes[0]).not.toHaveProperty("parameters");
  });

  it("fails on an archive that does not match its digest", async () => {
    await expect(build(hub({ templates: [studio({ digest: `sha256:${"a".repeat(64)}` })] }))).rejects.toThrow("does not match the digest");
  });

  it("fails when the served image is not the one of the archive", async () => {
    await expect(build(hub({ templates: [studio()], picture: Buffer.from("other") }))).rejects.toThrow("is not the image of the archive");
  });

  it("skips an entry that was never released", async () => {
    const catalogue = await build(hub({ templates: [studio({ digest: PLACEHOLDER })] }));
    expect(catalogue).toEqual({ schemaVersion: 1, recipes: [], agents: [], integrations: [] });
  });

  it("keeps a version released before images, without one", async () => {
    const catalogue = await build(hub({ templates: [studio({ described: { image: null } })] }));
    expect(catalogue.agents[0]).not.toHaveProperty("image");
  });

  it("gives the same output for the same releases", async () => {
    const releases = hub({ templates: [studio()] });
    expect(JSON.stringify(await build(releases))).toBe(JSON.stringify(await build(releases)));
  });

  it("fails when two entries have the same slug", async () => {
    await expect(build(hub({ templates: [studio(), studio()] }))).rejects.toThrow('two entries have the slug "studio');
  });

  it("advertises supported formats only, and links an Adapter to its Publisher", async () => {
    const publisher = {
      type: "publisher",
      id: "@opengroow/publisher-postiz",
      version: "1.0.0",
      description: "Publish",
      name: "Postiz",
      icon: null,
      capabilities: {
        instagram: { name: "Instagram", image: "supported", video: "uncertain" },
        "instagram-standalone": { name: "Instagram", video: "supported" },
        reddit: { name: "Reddit", video: "unsupported" },
      },
    };
    const adapter = {
      type: "analytics",
      id: "@opengroow/analytics-postiz",
      version: "1.0.0",
      description: "Read",
      name: "Postiz",
      icon: null,
      capabilities: { metrics: [{ key: "views", label: "Views", type: "counter" }] },
      publisher: "postiz",
    };
    const { integrations } = await build(
      hub({
        publishers: [{ described: publisher, tag: "publisher-postiz@1.0.0" }],
        analytics: [{ described: adapter, tag: "analytics-postiz@1.0.0" }],
      }),
    );
    expect(integrations[0].capabilities).toEqual([{ platform: "Instagram", contentTypes: ["video", "image"] }]);
    expect(integrations[1]).toMatchObject({ publisher: "publisher-postiz", capabilities: [{ key: "views", label: "Views" }] });
  });

  it("keeps a foreign scope in the slug", () => {
    expect(slugOf("@acme/source")).toBe("acme--source");
  });
});
