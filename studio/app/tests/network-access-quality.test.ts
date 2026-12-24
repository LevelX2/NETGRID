import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createStudioNetworkAccess,
  isPrivateLanAddress,
} from "../src/network-access.ts";
const lan = {
  address: "192.168.178.141",
  prefixLength: 24,
};
test("LAN is explicit and accepts only the selected subnet and exact hosts", () => {
  const local = createStudioNetworkAccess(4891);
  assert.equal(local.listenHost, "127.0.0.1");
  assert.equal(local.allowedPeer("192.168.178.20"), false);
  assert.equal(local.allowedHost("192.168.178.141:4891"), false);
  const access = createStudioNetworkAccess(4891, lan);
  assert.equal(access.listenHost, "0.0.0.0");
  for (const peer of [
    "127.0.0.1",
    "::1",
    "::ffff:127.0.0.1",
    "192.168.178.20",
    "::ffff:192.168.178.20",
  ])
    assert.equal(access.allowedPeer(peer), true, peer);
  for (const peer of [
    "192.168.177.20",
    "192.168.179.20",
    "10.1.1.2",
    "8.8.8.8",
    "::",
    "bad",
    "",
  ])
    assert.equal(access.allowedPeer(peer), false, peer);
  for (const host of [
    "localhost:4891",
    "LOCALHOST:4891",
    "127.0.0.1:4891",
    "[::1]:4891",
    "192.168.178.141:4891",
  ])
    assert.equal(access.allowedHost(host), true, host);
  for (const host of [
    "192.168.178.140:4891",
    "192.168.178.141:4892",
    "evil.example:4891",
    "localhost",
    "localhost:4891.evil.example",
  ])
    assert.equal(access.allowedHost(host), false, host);
  assert.equal(access.lanUrl, "http://192.168.178.141:4891");
  const selected = createStudioNetworkAccess(4892, {
    address: "192.168.179.141",
    prefixLength: lan.prefixLength,
  });
  assert.equal(selected.lanUrl, "http://192.168.179.141:4892");
  assert.equal(selected.allowedPeer("192.168.178.20"), false);
  assert.equal(selected.allowedPeer("::ffff:192.168.178.20"), false);
  assert.equal(selected.allowedHost("192.168.178.141:4891"), false);
  assert.equal(selected.allowedHost("192.168.179.141:4891"), false);
  assert.equal(selected.allowedPeer("192.168.179.20"), true);
  assert.equal(selected.allowedHost("192.168.179.141:4892"), true);
  // A different access object must not mutate the previously selected binding.
  assert.equal(access.allowedPeer("192.168.178.20"), true);
  assert.equal(access.allowedHost("192.168.178.141:4891"), true);
});
test("configuration rejects public addresses and invalid prefixes", () => {
  for (const address of [
    "10.0.0.1",
    "172.16.0.1",
    "172.31.255.254",
    "192.168.1.1",
  ])
    assert.equal(isPrivateLanAddress(address), true);
  for (const address of [
    "172.15.0.1",
    "172.32.0.1",
    "8.8.8.8",
    "127.0.0.1",
    "169.254.1.1",
    "::1",
    "192.168.1.999",
  ])
    assert.equal(isPrivateLanAddress(address), false);
  for (const [changed, code] of [
    [{ address: "8.8.8.8" }, "INVALID_LAN_ADDRESS"],
    [{ prefixLength: 0 }, "INVALID_LAN_PREFIX"],
    [{ prefixLength: 31 }, "INVALID_LAN_PREFIX"],
  ] as const)
    assert.throws(() =>
      createStudioNetworkAccess(4891, { ...lan, ...changed }),
      { code },
    );
});

test("a wide interface prefix never admits public peers", () => {
  const access = createStudioNetworkAccess(4891, { ...lan, prefixLength: 8 });
  assert.equal(access.allowedPeer("192.0.2.1"), false);
  assert.equal(access.allowedPeer("::ffff:192.0.2.1"), false);
  assert.equal(access.allowedPeer("192.168.178.20"), true);
});
