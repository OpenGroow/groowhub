#!/usr/bin/env node
/**
 * Builds catalog.json, which the GroowHub website reads, from the **published**
 * releases the three indexes point at (run by the catalogue workflow).
 *
 *   GROOWHUB_CLI=@opengroow/groowhub-cli@<version> node tools/build-catalogue.mjs [root]
 *
 * Each archive is downloaded, checked against the digest of its index entry and
 * read by `groowhub describe`, so this file never reads a package itself. An
 * image is linked on raw.githubusercontent.com at the commit of the release tag,
 * once the served bytes are known to be the ones of the archive.
 *
 * Any problem fails the whole run: nothing partial is written. The output only
 * depends on the indexes and the releases (no date).
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PLACEHOLDER_DIGEST = /^sha256:0{64}$/;
const CONTENT_TYPES = ["video", "image", "carousel", "article"];
/** What the website accepts in a URL segment. */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Index file, kind `describe` must report, and where the package lives in its repository. */
const INDEXES = [
  { file: "index.json", type: "agent", dir: (name) => `packages/${name}` },
  { file: "publishers.json", type: "publisher", dir: (name) => `packages/publisher/${name.replace(/^publisher-/, "")}` },
  { file: "analytics.json", type: "analytics", dir: (name) => `packages/analytics/${name.replace(/^analytics-/, "")}` },
];

const sha256 = (bytes) => `sha256:${createHash("sha256").update(bytes).digest("hex")}`;

function text(value, what) {
  if (typeof value !== "string" || !value) throw new Error(`${what} is missing`);
  return value;
}

function segment(value, what) {
  if (!SEGMENT.test(value ?? "")) throw new Error(`${what} "${value}" cannot be used in a URL`);
  return value;
}

/** `@opengroow/source` is `source`; any other scope stays in the name: `acme--source`. */
export function slugOf(id) {
  const [, scope, name] = /^(?:@([^/]+)\/)?([^/]+)$/.exec(id) ?? [];
  if (!name) throw new Error(`"${id}" is not a package name`);
  return segment(!scope || scope === "opengroow" ? name : `${scope}--${name}`, "slug");
}

const urlPath = (path) => path.split("/").map(encodeURIComponent).join("/");

/** Downloads one release and returns what the product reads in it, plus where its files are public. */
async function release(entry, index, { download, describe, resolveCommit }) {
  const { id, repository, tag, asset, digest } = entry;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository ?? "")) throw new Error(`${id}: invalid repository`);
  const [, name, version] = /^([a-z0-9][a-z0-9-]*)@([0-9A-Za-z.+-]+)$/.exec(tag ?? "") ?? [];
  if (!name) throw new Error(`${id}: invalid tag "${tag}"`);
  if (!/^[\w.-]+\.tgz$/.test(asset ?? "")) throw new Error(`${id}: invalid asset "${asset}"`);

  const archive = await download(`https://github.com/${repository}/releases/download/${tag}/${asset}`);
  if (sha256(archive) !== digest) throw new Error(`${id}: ${asset} does not match the digest of ${index.file}`);
  const described = await describe(archive, asset);
  if (described.type !== index.type) throw new Error(`${id}: ${index.file} points at a package of type "${described.type}"`);
  if (described.id !== id || described.version !== version) {
    throw new Error(`${id}: ${asset} holds ${described.id}@${described.version}, not ${id}@${version}`);
  }

  const dir = index.dir(name);
  let commit;
  const image = async (declared) => {
    if (!declared) return undefined;
    commit ??= await resolveCommit(repository, tag);
    const url = `https://raw.githubusercontent.com/${repository}/${commit}/${urlPath(`${dir}/${declared.path}`)}`;
    if (sha256(await download(url)) !== declared.sha256) throw new Error(`${id}: ${url} is not the image of the archive`);
    return url;
  };

  return {
    described,
    image,
    common: {
      slug: slugOf(id),
      id,
      version,
      verification: text(entry.verification, `${id}: verification`),
      sourceUrl: `https://github.com/${repository}/tree/${tag}/${dir}`,
    },
    fileUrl: (path) => `https://github.com/${repository}/blob/${tag}/${urlPath(`${dir}/${path}`)}`,
  };
}

async function agentEntries({ described, common, image, fileUrl }) {
  const missionTypes = described.missionTypes.map((m) => ({
    type: segment(m.type, `${common.id}: Mission type`),
    label: text(m.label, `${common.id}: label of ${m.type}`),
    kind: text(m.kind, `${common.id}: kind of ${m.type}`),
    ...(m.contentType ? { contentType: m.contentType } : {}),
  }));

  const recipes = [];
  for (const recipe of described.recipes) {
    const missionType = missionTypes.find((m) => m.type === recipe.missionType);
    if (!missionType) throw new Error(`${common.id}: Recipe ${recipe.id} has an unknown Mission type "${recipe.missionType}"`);
    const what = `${common.id}: Recipe ${recipe.id}`;
    const picture = await image(recipe.image);
    recipes.push({
      ...common,
      slug: `${common.slug}/${missionType.type}/${segment(recipe.id, what)}`,
      name: text(recipe.name, `${what}: name`),
      description: text(recipe.description, `${what}: description`),
      recipeId: recipe.id,
      agent: common.slug,
      missionType: missionType.type,
      missionTypeLabel: missionType.label,
      ...(missionType.contentType ? { contentType: missionType.contentType } : {}),
      ...(picture ? { image: picture } : {}),
      instructions: text(recipe.instructions, `${what}: instructions`),
      constraints: recipe.constraints ?? [],
      ...(recipe.parameters ? { parameters: recipe.parameters } : {}),
      fileUrl: fileUrl(recipe.path),
    });
  }

  const { mcpServers, httpServers, skills, plugins } = described.dependencies;
  const { tools, programs } = described.prerequisites;
  const picture = await image(described.image);
  const agent = {
    ...common,
    name: text(described.name, `${common.id}: name`),
    description: text(described.description, `${common.id}: description`),
    category: text(described.category, `${common.id}: category`),
    ...(picture ? { image: picture } : {}),
    missionTypes,
    recipes: recipes.map((recipe) => recipe.slug),
    dependencies: [
      ...mcpServers.map((name) => ({ kind: "MCP server", name })),
      ...httpServers.map((name) => ({ kind: "HTTP server", name })),
      ...skills.map((skill) => ({ kind: "Skill", name: skill.spec, ...(skill.version ? { version: skill.version } : {}) })),
      ...plugins.map((name) => ({ kind: "Plugin", name })),
    ],
    prerequisites: [
      ...tools.map((tool) => ({ kind: "Tool", name: tool.name, ...(tool.minVersion ? { version: tool.minVersion } : {}) })),
      ...programs.map((program) => ({ kind: "Program", name: program.name })),
    ],
    requirements: described.requirements,
  };
  return { agent, recipes };
}

function integrationEntry({ described, common }, entry) {
  const base = {
    ...common,
    name: text(described.name, `${common.id}: name`),
    description: text(described.description || entry.description, `${common.id}: description`),
    type: described.type,
    ...(described.icon ? { icon: described.icon } : {}),
  };
  if (described.type === "analytics") {
    return { ...base, capabilities: described.capabilities.metrics.map(({ key, label }) => ({ key, label })) };
  }
  // Only what is known to work is advertised. Two platform ids may share a name (Instagram).
  const platforms = new Map();
  for (const platform of Object.values(described.capabilities)) {
    const supported = CONTENT_TYPES.filter((type) => platform[type] === "supported");
    if (!supported.length) continue;
    const known = platforms.get(platform.name) ?? [];
    platforms.set(platform.name, CONTENT_TYPES.filter((type) => known.includes(type) || supported.includes(type)));
  }
  return { ...base, capabilities: [...platforms].map(([platform, contentTypes]) => ({ platform, contentTypes })) };
}

function assertUniqueSlugs(list, entries) {
  const seen = new Set();
  for (const { slug } of entries) {
    if (seen.has(slug)) throw new Error(`${list}: two entries have the slug "${slug}"`);
    seen.add(slug);
  }
}

/** `io` is how releases are reached, so the tests need no network. */
export async function buildCatalogue(root, io) {
  const catalogue = { schemaVersion: 1, recipes: [], agents: [], integrations: [] };
  /** Publisher id an Analytics Adapter declares, by Adapter slug. */
  const publisherOf = new Map();

  for (const index of INDEXES) {
    for (const entry of JSON.parse(readFileSync(join(root, index.file), "utf-8")).packages) {
      // Never released: nothing to show yet.
      if (PLACEHOLDER_DIGEST.test(entry.digest ?? "")) continue;
      const released = await release(entry, index, io);
      if (index.type === "agent") {
        const { agent, recipes } = await agentEntries(released);
        catalogue.agents.push(agent);
        catalogue.recipes.push(...recipes);
      } else {
        catalogue.integrations.push(integrationEntry(released, entry));
        if (released.described.publisher) publisherOf.set(released.common.slug, released.described.publisher);
      }
    }
  }

  // An Adapter names a Publisher by its id; the website links entries by slug.
  const publishers = new Set(catalogue.integrations.filter((e) => e.type === "publisher").map((e) => e.slug));
  catalogue.integrations = catalogue.integrations.map((entry) => {
    const id = publisherOf.get(entry.slug);
    if (!id) return entry;
    const slug = entry.slug.replace(/analytics-.*$/, `publisher-${id}`);
    return publishers.has(slug) ? { ...entry, publisher: slug } : entry;
  });

  for (const list of ["recipes", "agents", "integrations"]) assertUniqueSlugs(list, catalogue[list]);
  return catalogue;
}

async function request(url, headers = {}) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

function network(cli) {
  const token = process.env.GITHUB_TOKEN;
  return {
    download: async (url) => Buffer.from(await (await request(url)).arrayBuffer()),
    resolveCommit: async (repository, tag) => {
      const response = await request(`https://api.github.com/repos/${repository}/commits/${tag}`, {
        accept: "application/vnd.github.sha",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      });
      const sha = (await response.text()).trim();
      if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`${repository}@${tag}: cannot resolve the commit`);
      return sha;
    },
    describe: async (archive, asset) => {
      const dir = mkdtempSync(join(tmpdir(), "catalogue-"));
      try {
        writeFileSync(join(dir, asset), archive);
        return JSON.parse(
          execFileSync("npx", ["--yes", cli, "describe", join(dir, asset)], { cwd: dir, encoding: "utf-8", maxBuffer: 32 * 1024 * 1024 }),
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const cli = process.env.GROOWHUB_CLI;
    if (!cli) throw new Error("Set GROOWHUB_CLI to the groowhub CLI to run, e.g. @opengroow/groowhub-cli@0.15.0");
    const root = process.argv[2] ?? ".";
    const catalogue = await buildCatalogue(root, network(cli));
    writeFileSync(join(root, "catalog.json"), `${JSON.stringify(catalogue, null, 2)}\n`);
    console.log(`catalog.json: ${catalogue.agents.length} agents, ${catalogue.recipes.length} recipes, ${catalogue.integrations.length} integrations`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
