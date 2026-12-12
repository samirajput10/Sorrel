#!/usr/bin/env node
/**
 * Create the first administrator, or promote an existing account to admin.
 *
 *   npm run create-admin -- --email you@example.com --name "Your Name"
 *
 * You are prompted for a password (or pass --password, e.g. in CI).
 * Uses MONGODB_URI when set (from the environment, .env.local or .env),
 * otherwise the local file store at DATA_DIR/db.json (default .data).
 * An existing account keeps its password unless --password is given.
 */
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb);

for (const f of [".env.local", ".env"]) {
  if (existsSync(f) && typeof process.loadEnvFile === "function") {
    try {
      process.loadEnvFile(f);
    } catch {
      /* ignore malformed env files */
    }
  }
}

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return undefined;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : "";
}

function fail(msg) {
  console.error(`\n  ✗ ${msg}\n`);
  process.exit(1);
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
        else if (!s.includes("\n")) rl.output.write("*");
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function hashPassword(password) {
  const N = 16384, r = 8, p = 1;
  const salt = randomBytes(16);
  const hash = await scrypt(password.normalize("NFKC"), salt, 64, { N, r, p });
  return ["scrypt", N, r, p, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const id = () => Array.from(randomBytes(16), (b) => ALPHABET[b % ALPHABET.length]).join("");

async function main() {
  let email = arg("email") ?? (await ask("Email: "));
  email = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) fail("Enter a valid email address.");

  let password = arg("password");
  let name = arg("name");

  const store = process.env.MONGODB_URI ? await mongoStore() : await fileStore();
  const existing = await store.find(email);

  if (!existing) {
    name = (name ?? (await ask("Name: "))).replace(/\s+/g, " ").trim();
    if (!name || name.length > 80) fail("Enter a name (up to 80 characters).");
  }
  if (password === undefined && !existing) password = await ask("Password (min 12 chars, a letter and a number): ", true);
  if (password !== undefined) {
    if (password.length < 12 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      fail("Use 12–128 characters, including at least one letter and one number.");
    }
  }

  if (existing) {
    const set = { role: "admin" };
    if (password) set.passwordHash = await hashPassword(password);
    await store.update(existing.id, set);
    console.log(`\n  ✓ ${existing.name} <${email}> is now an administrator${password ? " (password updated)" : ""}.`);
  } else {
    await store.insert({
      id: id(),
      email,
      name,
      passwordHash: await hashPassword(password),
      createdAt: new Date().toISOString(),
      role: "admin",
      sessionVersion: 0,
    });
    console.log(`\n  ✓ Created administrator ${name} <${email}>.`);
  }
  console.log(`    Storage: ${store.label}`);
  console.log("    Sign in at /admin/login\n");
  await store.close();
}

async function fileStore() {
  const file = path.join(path.resolve(process.env.DATA_DIR || ".data"), "db.json");
  let data = {};
  if (existsSync(file)) data = JSON.parse(await fs.readFile(file, "utf8"));
  data.users ??= [];
  const save = async () => {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data), "utf8");
    await fs.rename(tmp, file);
  };
  return {
    label: file,
    find: async (email) => data.users.find((u) => u.email === email),
    update: async (uid, set) => {
      const u = data.users.find((x) => x.id === uid);
      Object.assign(u, set, { sessionVersion: (u.sessionVersion ?? 0) + 1 });
      await save();
    },
    insert: async (user) => {
      data.users.push(user);
      await save();
    },
    close: async () => {},
  };
}

async function mongoStore() {
  let MongoClient;
  try {
    ({ MongoClient } = await import("mongodb"));
  } catch {
    fail("MONGODB_URI is set but the mongodb package is not installed. Run npm install.");
  }
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
  } catch (e) {
    fail(`Could not connect to MongoDB: ${e.message}`);
  }
  const dbName = process.env.MONGODB_DB || "sorrel";
  const users = client.db(dbName).collection("users");
  await users.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
  await users.createIndex({ id: 1 }, { unique: true, partialFilterExpression: { id: { $type: "string" } } });
  return {
    label: `MongoDB database "${dbName}"`,
    find: (email) => users.findOne({ email }),
    update: (uid, set) => users.updateOne({ id: uid }, { $set: set, $inc: { sessionVersion: 1 } }),
    insert: (user) => users.insertOne(user),
    close: () => client.close(),
  };
}

main().catch((e) => fail(e?.message ?? String(e)));
