import express from "express";
import cors from "cors";
import helmet from "helmet";
import multer from "multer";
import { promises as fs, createWriteStream } from "node:fs";
import path from "node:path";
import os from "node:os";
import dns from "node:dns/promises";
import net from "node:net";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const app = express();
const port = Number(process.env.PORT || 8080);
const tempDir = process.env.TEMP_DIR || path.join(os.tmpdir(), "baro-convert");
const maxBytes = Number(process.env.MAX_FILE_MB || 500) * 1024 * 1024;
const maxDuration = Number(process.env.MAX_DURATION_SECONDS || 1800);
const ttlMs = Number(process.env.FILE_TTL_SECONDS || 3600) * 1000;
const allowedOrigin = process.env.ALLOWED_ORIGIN || "https://seoyoon1234.github.io";
const jobs = new Map();

await fs.mkdir(tempDir, { recursive: true });
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: allowedOrigin.split(",").map(value => value.trim()), methods: ["GET", "POST"] }));
app.use(express.json({ limit: "16kb" }));
const upload = multer({ dest: tempDir, limits: { fileSize: maxBytes, files: 1 } });

function isPrivate(address) {
  if (net.isIPv4(address)) {
    const n = address.split(".").map(Number);
    return n[0] === 10 || n[0] === 127 || n[0] === 0 || (n[0] === 169 && n[1] === 254) || (n[0] === 172 && n[1] >= 16 && n[1] <= 31) || (n[0] === 192 && n[1] === 168) || (n[0] >= 224);
  }
  const value = address.toLowerCase();
  return value === "::1" || value === "::" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe8") || value.startsWith("fe9") || value.startsWith("fea") || value.startsWith("feb");
}

async function validateRemoteUrl(raw) {
  const parsed = new URL(raw);
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error("허용되지 않는 URL입니다.");
  const records = await dns.lookup(parsed.hostname, { all: true });
  if (!records.length || records.some(record => isPrivate(record.address))) throw new Error("내부 네트워크 주소는 사용할 수 없습니다.");
  return parsed;
}

async function downloadRemote(raw, target) {
  let current = raw;
  for (let redirects = 0; redirects <= 3; redirects++) {
    await validateRemoteUrl(current);
    const response = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(60_000), headers: { "user-agent": "BaroConvert/1.0" } });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("잘못된 리디렉션입니다.");
      current = new URL(location, current).toString();
      continue;
    }
    if (!response.ok || !response.body) throw new Error(`미디어를 가져오지 못했습니다 (${response.status}).`);
    const length = Number(response.headers.get("content-length") || 0);
    if (length > maxBytes) throw new Error("파일 크기 제한을 초과했습니다.");
    let received = 0;
    const stream = Readable.fromWeb(response.body).map(chunk => {
      received += chunk.length;
      if (received > maxBytes) throw new Error("파일 크기 제한을 초과했습니다.");
      return chunk;
    });
    await pipeline(stream, createWriteStream(target, { flags: "wx" }));
    return;
  }
  throw new Error("리디렉션이 너무 많습니다.");
}

function run(command, args, timeout = 35 * 60_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { shell: false, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", chunk => { stdout = (stdout + chunk).slice(-8000); });
    child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-8000); });
    const timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error("작업 시간이 초과되었습니다.")); }, timeout);
    child.on("error", reject);
    child.on("close", code => { clearTimeout(timer); code === 0 ? resolve(stdout || stderr) : reject(new Error(stderr.split("\n").filter(Boolean).at(-1) || "변환에 실패했습니다.")); });
  });
}

async function durationOf(input) {
  const output = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", input], 60_000);
  const seconds = Number(output.trim());
  if (!Number.isFinite(seconds)) throw new Error("미디어 길이를 확인할 수 없습니다.");
  if (seconds > maxDuration) throw new Error(`최대 ${Math.floor(maxDuration / 60)}분까지만 변환할 수 있습니다.`);
}

function outputArgs(input, output, format, quality) {
  if (format === "mp3") {
    const bitrate = ["128", "192", "320"].includes(String(quality)) ? String(quality) : "192";
    return ["-y", "-i", input, "-vn", "-c:a", "libmp3lame", "-b:a", `${bitrate}k`, output];
  }
  const height = String(quality) === "720" ? "720" : "1080";
  return ["-y", "-i", input, "-vf", `scale=-2:'min(${height},ih)'`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output];
}

async function processJob(job, sourcePromise) {
  try {
    job.status = "downloading";
    await sourcePromise;
    job.status = "processing";
    await durationOf(job.input);
    await run("ffmpeg", outputArgs(job.input, job.output, job.format, job.quality));
    job.status = "done";
    job.expiresAt = Date.now() + ttlMs;
  } catch (error) {
    job.status = "failed";
    job.error = error.message || "변환에 실패했습니다.";
    await fs.rm(job.output, { force: true }).catch(() => {});
  } finally {
    await fs.rm(job.input, { force: true }).catch(() => {});
  }
}

function makeJob(format, quality, input) {
  if (!['mp3', 'mp4'].includes(format)) throw new Error("지원하지 않는 파일 형식입니다.");
  const id = crypto.randomUUID();
  const output = path.join(tempDir, `${id}.${format}`);
  const job = { id, status: "queued", format, quality, input, output, createdAt: Date.now(), expiresAt: null, error: null };
  jobs.set(id, job);
  return job;
}

app.get("/health", (_req, res) => res.json({ ok: true }));
app.post("/api/jobs/url", async (req, res) => {
  try {
    await validateRemoteUrl(req.body.url);
    const input = path.join(tempDir, `${crypto.randomUUID()}.input`);
    const job = makeJob(req.body.format, req.body.quality, input);
    processJob(job, downloadRemote(req.body.url, input));
    res.status(202).json({ jobId: job.id });
  } catch (error) { res.status(400).json({ error: error.message }); }
});
app.post("/api/jobs/upload", upload.single("file"), (req, res) => {
  try {
    if (!req.file) throw new Error("파일을 선택해주세요.");
    const job = makeJob(req.body.format, req.body.quality, req.file.path);
    processJob(job, Promise.resolve());
    res.status(202).json({ jobId: job.id });
  } catch (error) { if (req.file) fs.rm(req.file.path, { force: true }).catch(() => {}); res.status(400).json({ error: error.message }); }
});
app.get("/api/jobs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: "작업을 찾을 수 없습니다." });
  res.json({ id: job.id, status: job.status, format: job.format, error: job.error, downloadUrl: job.status === "done" ? `/api/jobs/${job.id}/download` : null });
});
app.get("/api/jobs/:id/download", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== "done") return res.status(404).json({ error: "다운로드할 파일이 없습니다." });
  res.download(job.output, `converted.${job.format}`);
});
app.use((error, _req, res, _next) => res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 500).json({ error: error.code === "LIMIT_FILE_SIZE" ? "파일 크기 제한을 초과했습니다." : "서버 오류가 발생했습니다." }));

setInterval(async () => {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if ((job.expiresAt && now > job.expiresAt) || now - job.createdAt > ttlMs * 2) {
      await fs.rm(job.input, { force: true }).catch(() => {});
      await fs.rm(job.output, { force: true }).catch(() => {});
      jobs.delete(id);
    }
  }
}, 60_000).unref();

app.listen(port, () => console.log(`Baro Convert API listening on ${port}`));
