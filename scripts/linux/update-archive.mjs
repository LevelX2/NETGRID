import { spawn } from "node:child_process";
import { createHash, timingSafeEqual } from "node:crypto";
import { constants } from "node:fs";
import {
  lstat,
  mkdtemp,
  open,
  realpath,
  rm,
  statfs,
  unlink,
} from "node:fs/promises";
import { isAbsolute, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("./update-archive.py", import.meta.url));
const safeBasename = /^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/;
const readFlags =
  constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW;
const directoryFlags = readFlags | constants.O_DIRECTORY;
const maxCompressed = 4 * 1024 ** 3;
const reserve = 16n * 1024n ** 2n;
const archiveDeadline = 15 * 60 * 1000;

function fail(code) {
  return Object.assign(new Error(code), { code });
}

function requirePath(path) {
  if (
    typeof path !== "string" ||
    !isAbsolute(path) ||
    !path.startsWith(sep) ||
    resolve(path) !== path
  )
    throw fail("update_archive_path");
}

function descriptorPath(fd, name) {
  return "/proc/self/fd/" + fd + "/" + name;
}

async function openDirectory(path) {
  requirePath(path);
  let current = await open("/", directoryFlags);
  try {
    for (const component of path.split("/").slice(1).filter(Boolean)) {
      const next = await open(
        descriptorPath(current.fd, component),
        directoryFlags,
      );
      await current.close();
      current = next;
    }
    return current;
  } catch (error) {
    await current.close();
    throw error;
  }
}

async function openArchive({ archivePath, archiveDirectoryFd, archiveName }) {
  if (archiveDirectoryFd !== undefined) {
    if (
      archivePath !== undefined ||
      !Number.isSafeInteger(archiveDirectoryFd) ||
      archiveDirectoryFd < 0 ||
      typeof archiveName !== "string" ||
      !safeBasename.test(archiveName)
    )
      throw fail("update_archive_path");
    return open(descriptorPath(archiveDirectoryFd, archiveName), readFlags);
  }
  requirePath(archivePath);
  const slash = archivePath.lastIndexOf("/");
  const basename = archivePath.slice(slash + 1);
  if (!basename || archiveName !== undefined) throw fail("update_archive_path");
  const directory = await openDirectory(archivePath.slice(0, slash) || "/");
  try {
    return await open(descriptorPath(directory.fd, basename), readFlags);
  } finally {
    await directory.close();
  }
}

async function copyVerified(
  source,
  path,
  expectedSize,
  expectedSha256,
  signal,
) {
  const stat = await source.stat();
  if (!stat.isFile()) throw fail("update_archive_source_not_regular");
  if (stat.size !== expectedSize) throw fail("update_archive_size_mismatch");
  const snapshot = await open(path, "wx", 0o600);
  try {
    let count = 0;
    const digest = createHash("sha256");
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    while (true) {
      signal.throwIfAborted();
      const { bytesRead } = await source.read(buffer);
      if (!bytesRead) break;
      count += bytesRead;
      if (count > expectedSize) throw fail("update_archive_size_mismatch");
      digest.update(buffer.subarray(0, bytesRead));
      for (let offset = 0; offset < bytesRead; ) {
        const { bytesWritten } = await snapshot.write(
          buffer,
          offset,
          bytesRead - offset,
        );
        if (!bytesWritten) throw fail("update_archive_snapshot_write");
        offset += bytesWritten;
      }
    }
    if (count !== expectedSize) throw fail("update_archive_size_mismatch");
    if (!timingSafeEqual(digest.digest(), Buffer.from(expectedSha256, "hex")))
      throw fail("update_archive_sha256_mismatch");
  } finally {
    await snapshot.close();
  }
}

async function unpack(stage, signal) {
  const { stdout, status, error, stderr } = await new Promise((resolve) => {
    const child = spawn(
      "/usr/bin/python3",
      [
        "-I",
        "-S",
        helper,
        "/proc/self/fd/3/.package.tar.gz",
        "/proc/self/fd/3",
      ],
      { signal, stdio: ["ignore", "pipe", "pipe", stage.fd] },
    );
    let stdout = "";
    let stderr = "";
    let error;
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    for (const [pipe, output] of [
      [child.stdout, "stdout"],
      [child.stderr, "stderr"],
    ]) {
      pipe.on("data", (chunk) => {
        if (output === "stdout") stdout += chunk;
        else stderr += chunk;
        if (stdout.length + stderr.length > 8 * 1024) child.kill();
      });
    }
    child.on("error", (received) => (error = received));
    child.on("close", (status) => resolve({ stdout, status, error, stderr }));
  });
  signal.throwIfAborted();
  if (error?.code === "ENOENT")
    throw fail("update_archive_python3_unavailable");
  if (status !== 0) {
    const helperCode = /^update_archive_[a-z_]+$/u.exec(stderr.trim());
    throw fail(helperCode ? helperCode[0] : "update_archive_helper_failed");
  }
  let value;
  try {
    value = JSON.parse(stdout);
  } catch {
    throw fail("update_archive_helper_invalid_result");
  }
  if (
    typeof value?.rootName !== "string" ||
    !safeBasename.test(value.rootName) ||
    !Number.isSafeInteger(value.expandedBytes) ||
    value.expandedBytes < 0 ||
    !Number.isSafeInteger(value.entryCount) ||
    value.entryCount < 1
  )
    throw fail("update_archive_helper_invalid_result");
  return value;
}

/**
 * Stage an already manifest-bound Linux archive, never promote it.
 * The privileged caller owns the protected parent and the returned stage.
 * Callers with an unprivileged spool should pass a held directory descriptor.
 */
export async function extractUpdateArchive({
  archivePath,
  archiveDirectoryFd,
  archiveName,
  stagingParent,
  expectedSize,
  expectedSha256,
  signal,
}) {
  if (
    !Number.isSafeInteger(expectedSize) ||
    expectedSize < 1 ||
    expectedSize > maxCompressed ||
    typeof expectedSha256 !== "string" ||
    !/^[a-f0-9]{64}$/u.test(expectedSha256)
  )
    throw fail("update_archive_invalid_identity");
  const cancelled = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(archiveDeadline)])
    : AbortSignal.timeout(archiveDeadline);
  let parent;
  let source;
  let stage;
  let stagingPath;
  try {
    cancelled.throwIfAborted();
    parent = await openDirectory(stagingParent);
    const parentStat = await parent.stat();
    if (
      typeof process.getuid !== "function" ||
      parentStat.uid !== process.getuid() ||
      (parentStat.mode & 0o022) !== 0 ||
      (await realpath(stagingParent)) !== stagingParent
    )
      throw fail("update_archive_unprotected_staging");

    const space = await statfs(descriptorPath(parent.fd, "."), {
      bigint: true,
    });
    if (space.bavail * space.bsize < BigInt(expectedSize) + reserve)
      throw fail("update_archive_insufficient_space");
    source = await openArchive({
      archivePath,
      archiveDirectoryFd,
      archiveName,
    });
    const anchored = await mkdtemp(descriptorPath(parent.fd, "stage-"));
    stagingPath = join(
      stagingParent,
      anchored.slice(anchored.lastIndexOf("/") + 1),
    );
    if ((await realpath(anchored)) !== stagingPath)
      throw fail("update_archive_unprotected_staging");
    stage = await open(anchored, directoryFlags);
    const snapshot = descriptorPath(stage.fd, ".package.tar.gz");
    await copyVerified(
      source,
      snapshot,
      expectedSize,
      expectedSha256,
      cancelled,
    );
    await source.close();
    source = undefined;
    const result = await unpack(stage, cancelled);
    cancelled.throwIfAborted();
    const rootPath = join(stagingPath, result.rootName);
    const root = await lstat(descriptorPath(stage.fd, result.rootName));
    if (
      !root.isDirectory() ||
      root.uid !== process.getuid() ||
      (root.mode & 0o022) !== 0 ||
      (await realpath(descriptorPath(stage.fd, result.rootName))) !== rootPath
    )
      throw fail("update_archive_unprotected_staging");
    await unlink(snapshot);
    return { stagingPath, rootPath, ...result };
  } catch (error) {
    if (stagingPath !== undefined) {
      // Only a directory created by this invocation is owned by this cleanup.
      await rm(
        descriptorPath(
          parent.fd,
          stagingPath.slice(stagingPath.lastIndexOf("/") + 1),
        ),
        {
          force: true,
          recursive: true,
        },
      );
    }
    if (cancelled.aborted)
      throw fail(
        signal?.aborted ? "update_archive_aborted" : "update_archive_timeout",
      );
    if (["ENOSPC", "EDQUOT"].includes(error?.code))
      throw fail("update_archive_insufficient_space");
    if (["ELOOP", "ENOTDIR"].includes(error?.code))
      throw fail("update_archive_path");
    if (["EACCES", "EPERM"].includes(error?.code))
      throw fail("update_archive_permission_denied");
    if (error?.code === "ENOENT") throw fail("update_archive_missing_path");
    if (/^update_archive_[a-z0-9_]+$/.test(error?.code)) throw error;
    throw fail("update_archive_io_failed");
  } finally {
    await source?.close();
    await stage?.close();
    await parent?.close();
  }
}
