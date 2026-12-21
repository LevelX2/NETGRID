"""Loopback-only HTTPS CONNECT relay for NETGRID's GitHub artifact downloads."""
import asyncio
import ipaddress
import re
import socket

REQUEST = re.compile(
    rb"CONNECT (productionresultssa[0-9]+\.blob\.core\.windows\.net"
    rb"|release-assets\.githubusercontent\.com|objects\.githubusercontent\.com"
    rb"|github-production-release-asset-2e65be\.s3\.amazonaws\.com):443 HTTP/1\.[01]"
)


async def copy(reader, writer):
    while chunk := await reader.read(65536):
        writer.write(chunk)
        await writer.drain()


async def tunnel(reader, writer):
    async with asyncio.timeout(5):
        headers = await reader.readuntil(b"\r\n\r\n")
    match = REQUEST.fullmatch(headers.split(b"\r\n", 1)[0])
    if not match:
        writer.write(b"HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n")
        await writer.drain()
        return
    async with asyncio.timeout(15):
        addresses = await asyncio.get_running_loop().getaddrinfo(
            match[1].decode("ascii"), 443, family=socket.AF_INET, type=socket.SOCK_STREAM
        )
        # Connect only to an address from this lookup. Never resolve a second time.
        ip = ipaddress.ip_address(addresses[0][4][0])
        if not ip.is_global or ip.is_multicast:
            return
        remote, upstream = await asyncio.open_connection(str(ip), 443)
    tasks = []
    try:
        writer.write(b"HTTP/1.1 200 Connection Established\r\n\r\n")
        await writer.drain()
        tasks = [asyncio.create_task(copy(reader, upstream)),
                 asyncio.create_task(copy(remote, writer))]
        await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    finally:
        upstream.close()
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


async def client(reader, writer):
    try:
        async with asyncio.timeout(610):
            await tunnel(reader, writer)
    except (OSError, asyncio.IncompleteReadError, asyncio.LimitOverrunError):
        writer.transport.abort()
    finally:
        writer.close()


async def main():
    async with await asyncio.start_server(client, "127.0.0.1", 19289, limit=8192) as server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
