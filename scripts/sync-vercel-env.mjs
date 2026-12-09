/**
 * Sync selected env keys from local .env.local → Vercel (Production/Preview/Development).
 * - Does NOT print secret values
 * - Does NOT modify .env.local
 * - Does NOT write secrets into git-tracked files
 *
 * Usage:
 *   node scripts/sync-vercel-env.mjs
 *   node scripts/sync-vercel-env.mjs --yes
 *
 * Requires: logged-in Vercel CLI + linked project (`npx vercel link`)
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const ROOT = path.resolve(import.meta.dirname, "..");
const ENV_FILE = path.join(ROOT, ".env.local");

/** Keys to sync (order preserved). Skip if missing/empty in .env.local unless prompted. */
const KEYS = [
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "NEXT_PUBLIC_SITE_URL",
];

const ENVIRONMENTS = ["production", "preview", "development"];
const AUTO_YES = process.argv.includes("--yes");

function parseEnvFile(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) {
    return map;
  }
  const text = fs.readFileSync(filePath, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    map.set(key, value);
  }
  return map;
}

function mask(value) {
  if (!value) return "(empty)";
  if (value.length <= 6) return "***";
  return `${value.slice(0, 2)}…${value.slice(-2)} (${value.length} chars)`;
}

function run(cmd, args, { input, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: cwd || ROOT,
      shell: true,
      stdio: ["pipe", "pipe", "pipe"],
      env: process.env,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    if (input != null) {
      child.stdin.write(input);
      child.stdin.end();
    } else {
      child.stdin.end();
    }
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

async function vercel(args, input) {
  // Prefer local/npx vercel
  return run("npx", ["--yes", "vercel@latest", ...args], { input });
}

async function ask(question) {
  if (AUTO_YES) return "y";
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await new Promise((resolve) => {
    rl.question(question, resolve);
  });
  rl.close();
  return String(answer || "").trim().toLowerCase();
}

async function ensureLinked() {
  const projectJson = path.join(ROOT, ".vercel", "project.json");
  if (fs.existsSync(projectJson)) {
    return true;
  }
  console.log("โปรเจกต์ยังไม่ได้ลิงก์กับ Vercel (.vercel/project.json ไม่พบ)");
  console.log("รัน: npx vercel link   แล้วค่อยรันสคริปต์นี้อีกครั้ง");
  return false;
}

async function upsertEnv(key, value, environment) {
  // Remove existing (ignore failure), then add fresh for that environment
  await vercel(["env", "rm", key, environment, "--yes"]);
  const added = await vercel(["env", "add", key, environment], `${value}\n`);
  if (added.code !== 0) {
    const err = `${added.stderr || added.stdout}`.trim();
    throw new Error(err || `vercel env add failed for ${key}/${environment}`);
  }
}

async function main() {
  console.log("Sync local .env.local → Vercel env (secrets not printed)\n");

  if (!fs.existsSync(ENV_FILE)) {
    console.error("ไม่พบไฟล์ .env.local — ยกเลิก");
    process.exit(1);
  }

  const who = await vercel(["whoami"]);
  if (who.code !== 0) {
    console.error("ยังไม่ได้ล็อกอิน Vercel CLI");
    console.error("รัน: npx vercel login");
    process.exit(1);
  }
  console.log(`Vercel user: ${who.stdout.trim() || "(ok)"}`);

  if (!(await ensureLinked())) {
    process.exit(1);
  }

  const local = parseEnvFile(ENV_FILE);
  const plan = [];

  for (const key of KEYS) {
    const value = local.get(key)?.trim() ?? "";
    if (!value) {
      console.log(`- SKIP ${key} (ว่างใน .env.local)`);
      continue;
    }
    if (key === "NEXT_PUBLIC_SKIP_PROFILE_GATE") {
      console.log(`- SKIP ${key} (ไม่ซิงก์ขึ้น production โดยค่าเริ่มต้น)`);
      continue;
    }
    plan.push({ key, value });
    console.log(`- READY ${key} = ${mask(value)}`);
  }

  if (plan.length === 0) {
    console.log("\nไม่มีตัวแปรที่จะซิงก์");
    process.exit(0);
  }

  console.log(`\nจะอัปเดต ${plan.length} ตัวแปร × ${ENVIRONMENTS.length} environments`);
  const ans = await ask("ดำเนินการต่อหรือไม่? [y/N] ");
  if (ans !== "y" && ans !== "yes") {
    console.log("ยกเลิก");
    process.exit(0);
  }

  for (const { key, value } of plan) {
    for (const environment of ENVIRONMENTS) {
      process.stdout.write(`  ${key} → ${environment} ... `);
      try {
        await upsertEnv(key, value, environment);
        console.log("ok");
      } catch (error) {
        console.log("FAIL");
        console.error(`    ${error instanceof Error ? error.message : error}`);
      }
    }
  }

  console.log("\nเสร็จแล้ว — ตรวจใน Vercel Dashboard → Settings → Environment Variables");
  console.log("ถ้าเปลี่ยน NEXT_PUBLIC_* ให้ Redeploy โปรเจกต์");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
