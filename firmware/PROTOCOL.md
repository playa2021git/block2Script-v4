# B2SV3 USB protocol 1

Web Serial, 115200 8N1. Byte values below are decimal unless prefixed with 0x. Multibyte fields are little-endian. Numbers on the radio link use the stock MakeCode radio library.

The host begins a session with four bytes [255,1,1,0]. The board stops previous outputs and replies on channel 0 with [2,2,1,66,50,83,3,1,1,0,2]. The final five bytes after B2S identify V3, protocol 1 and version 1.0.2. A session begins in group 1 at power 6. Host commands and board replies use [255,op,1,channel,length,payload…,checksum]. The checksum is the sum of all preceding bytes modulo 255. Host op 16 uses channel 0 and a payload of 1 to 20 bytes beginning with a command ID. Command 65 alone can also be 21 bytes to accommodate the trailing NUL. Board op 1 carries readings and op 33 carries notifications.

| Command | Data after ID |
|---|---|
| 1, 2 | Microphone enable byte or touch pin and enable byte |
| 33–37 | Microbit More digital, PWM, servo, pull and event configuration |
| 64–67 | Clear, text, upper and lower matrix rows |
| 96, 97 | Stop, or period in microseconds (u32) and volume |
| 129, 130 | Label with 8 bytes then numeric or text payload |
| 160, 161 | Group 0–255, power 0–7 |
| 162, 163, 164 | f64, UTF-8 string up to 19 bytes, or f64 followed by a UTF-8 name up to 8 bytes |
| 176 | Tare |
| 224–226 | Read analog P0–P2 |
| 240, 241, 242 | Heartbeat, stop outputs, enable compass |

| Channel | Payload |
|---|---|
| 1, 2 | Microbit More state (7 bytes) and motion (18 bytes) |
| 16, 17, 48 | Pin, action, label notifications (20 bytes) |
| 32–34 | Analog input (u16) |
| 49 | Type (0 number, 1 string, 2 named value), signed RSSI byte, f64 and optional UTF-8 string or name |
| 50 | I²C probe success byte then signed i32 grams, zero if absent |
| 51 | Output receipt (4 bytes). Command ID, detail byte and u16 value |

Command 65 contains a delay in 10 ms units, up to 18 printable ASCII bytes and a NUL. The firmware scrolls a complete string in its own fiber. Command 66 stages 15 brightness bytes. Command 67 provides the last 10 bytes within 500 ms. Only the complete pair replaces the display, in row-major order. A stop, new session, clear or text command discards the staged rows.

Channel 51 is diagnostic. It reports what the firmware handled, without measuring light, voltage or acoustic output. IDs 33 and 34 report pin and percent. ID 34 uses static low/high for the endpoints and PWM in between. IDs 64 and 67 report zero and lit pixels in the display buffer, respectively. ID 65 reports the accepted character count. ID 97 reports volume (0–255) and frequency in Hz. ID 96 reports zeros. Unused detail bytes are zero. The browser counts one instruction per matrix pair and one per other supported command. Counters reset on handshake. Receipts can be dropped on stop or queue overflow. Never retry an output automatically based on these counters.

Host heartbeat every 250 ms. No valid state for 1050 ms closes the host link. No heartbeat for 1400 ms disables the session and drives controlled outputs low in a separate board fiber. Restart requires a new handshake. These times are targets subject to scheduling and hardware response. Use independent electrical protection.

Mini Scales address 0x26 uses register 0x10, repeated start and Float32LE. Tare writes [0x50,1] and pauses sampling for 300 ms. Polling is independent of radio. A missed probe invalidates the reading.
