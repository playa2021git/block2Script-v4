# B2SV3 USB protocol 1

Web Serial, 115200 8N1. Byte values below are decimal unless prefixed with 0x. Multibyte fields are little-endian. Numbers on the radio link use the stock MakeCode radio library.

The host begins a session with four bytes [255,1,1,0]. The board stops previous outputs and replies on channel 0 with [2,2,1,66,50,83,3,1,1,0,1]. The final five bytes after B2S identify V3, protocol 1 and version 1.0.1. A session begins in group 1 at power 6. Host commands and board replies use [255,op,1,channel,length,payload…,checksum]. The checksum is the sum of all preceding bytes modulo 255. Host op 16 uses channel 0 and a payload of 1 to 20 bytes beginning with a command ID. Board op 1 carries readings and op 33 carries notifications.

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

Host heartbeat every 250 ms. No valid state for 1050 ms closes the host link. No heartbeat for 1400 ms disables the session and drives controlled outputs low in a separate board fiber. Restart requires a new handshake. These times are targets subject to scheduling and hardware response. Use independent electrical protection.

Mini Scales address 0x26 uses register 0x10, repeated start and Float32LE. Tare writes [0x50,1] and pauses sampling for 300 ms. Polling is independent of radio. A missed probe invalidates the reading.
