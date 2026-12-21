// The socket accepts a package identity, never a path, URL or executable.
export function updatePin(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length !== 5 ||
    value.id !== "linux-x64-tar.gz" ||
    typeof value.version !== "string" ||
    !/^[0-9][0-9A-Za-z.+-]{0,62}$/.test(value.version) ||
    typeof value.build !== "string" ||
    !/^[1-9][0-9]{0,15}$/.test(value.build) ||
    !Number.isSafeInteger(Number(value.build)) ||
    typeof value.commit !== "string" ||
    !/^[a-f0-9]{40}$/.test(value.commit) ||
    typeof value.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(value.sha256)
  )
    throw Error("invalid_update_pin");
  const { id, version, build, commit, sha256 } = value;
  return { id, version, build, commit, sha256 };
}

export function sameUpdatePin(a, b) {
  if (!a || !b) return a === b;
  return (
    a.id === b.id &&
    a.version === b.version &&
    a.build === b.build &&
    a.commit === b.commit &&
    a.sha256 === b.sha256
  );
}
