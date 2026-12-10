#!/usr/bin/env python3
"""Talk to a Kanakku device over Bluetooth from the laptop (what the phone app will do).

  python ble_console.py                       # find devices, print status
  python ble_console.py '{"cmd":"scan"}'      # send any command from PROTOCOL.md
  python ble_console.py '{"cmd":"add_wifi","ssid":"Phone","pass":"secret"}'

Needs: pip install bleak
"""
import asyncio
import json
import sys

from bleak import BleakClient, BleakScanner

SVC = "4b414e4b-4b55-4000-8000-000000000001"
STATUS = "4b414e4b-4b55-4000-8000-000000000002"
CMD = "4b414e4b-4b55-4000-8000-000000000003"


async def main():
    print("Scanning 6 s for Kanakku devices...")
    found = await BleakScanner.discover(timeout=6, service_uuids=[SVC], return_adv=True)
    if not found:
        print("None found. Is the device powered and within a few metres?")
        return
    for addr, (dev, adv) in found.items():
        print(f"  {adv.local_name or dev.name}  {addr}  rssi {adv.rssi}")
    dev = next(iter(found.values()))[0]
    async with BleakClient(dev) as client:
        print(f"Connected to {dev.name}")
        raw = await client.read_gatt_char(STATUS)
        print("STATUS", json.dumps(json.loads(raw), indent=1))
        if len(sys.argv) > 1:
            done = asyncio.Event()

            def on_note(_, data):
                msg = data.decode(errors="replace")
                print("<-", msg)
                try:
                    m = json.loads(msg)
                except ValueError:
                    return
                if m.get("t") == "scan_done" or (m.get("t") == "ack" and m.get("msg") != "scanning"):
                    done.set()

            await client.start_notify(STATUS, on_note)
            print("->", sys.argv[1])
            await client.write_gatt_char(CMD, sys.argv[1].encode(), response=True)
            try:
                await asyncio.wait_for(done.wait(), 15)
                await asyncio.sleep(1)
            except asyncio.TimeoutError:
                print("(no reply in 15 s)")


asyncio.run(main())
