# Bambu Printer Monitor Plugin for OpenClaw

Real-time Bambu Lab printer monitoring via MQTT. Get instant notifications on print events without polling.

## Features

- 🖨️ **Print started** - Notifies when a print job begins
- 📊 **Progress milestones** - Updates at 25%, 50%, 75%, 100% (configurable)
- ✅ **Print completed** - Notifies when print finishes successfully
- ❌ **Print failed** - Alerts on print failures
- ⏸️ **Print paused/stopped** - Notifies on pause or manual stop
- ⚠️ **Error detection** - Alerts on printer errors

## Requirements

- `mosquitto_sub` CLI tool (install via `brew install mosquitto` on macOS)
- Bambu printer on the same network (LAN mode)
- Printer access code (found in printer settings)

## Installation

### From local directory:
```bash
openclaw plugins install /path/to/bambu-printer
```

### From GitHub (once published):
```bash
openclaw plugins install github:yourusername/bambu-printer-plugin
```

## Configuration

Add to your `openclaw.json`:

```json5
{
  plugins: {
    entries: {
      "bambu-printer": {
        enabled: true,
        config: {
          ip: "192.168.1.xxx",        // Your printer's IP
          password: "xxxxxxxx",        // Access code from printer
          notifyChannel: "telegram",   // Optional: channel for notifications
          notifyTo: "123456789",       // Optional: recipient ID
          progressMilestones: [25, 50, 75, 100]  // Optional: customize milestones
        }
      }
    }
  }
}
```

### Finding your printer's access code

1. On the printer touchscreen, go to **Settings** → **General** → **LAN Only Mode**
2. Enable LAN Only Mode if not already enabled
3. The access code is displayed on screen (8 characters)

### Configuration options

| Option | Type | Required | Default | Description |
|--------|------|----------|---------|-------------|
| `ip` | string | ✅ | - | Printer IP address |
| `password` | string | ✅ | - | Printer access code |
| `port` | number | - | 8883 | MQTT port |
| `username` | string | - | "bblp" | MQTT username |
| `notifyChannel` | string | - | - | Channel for notifications (telegram, discord, etc.) |
| `notifyTo` | string | - | - | Recipient ID for notifications |
| `progressMilestones` | number[] | - | [25,50,75,100] | Progress percentages to notify on |

## How it works

The plugin connects to your Bambu printer's local MQTT broker and subscribes to status updates. When the printer state changes (print starts, progress milestones, completion, errors), it sends notifications through your configured channel.

This is event-driven (no polling), so notifications are instant and there's no unnecessary API usage.

## Troubleshooting

**"Missing ip or password in config"**
- Ensure both `ip` and `password` are set in the plugin config

**No notifications received**
- Check that `notifyChannel` and `notifyTo` are configured
- Verify the printer is reachable (`ping <printer-ip>`)
- Check OpenClaw logs for connection errors

**MQTT connection fails**
- Ensure `mosquitto_sub` is installed (`brew install mosquitto`)
- Verify LAN Only Mode is enabled on the printer
- Check the access code is correct

## License

MIT
