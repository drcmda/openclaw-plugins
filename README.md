# OpenClaw Plugins

Custom plugins for OpenClaw.

## Plugins

| Plugin | Description |
|--------|-------------|
| [bambu-printer](./bambu-printer) | Real-time Bambu Lab printer monitoring via MQTT |
| [slack-monitor](./slack-monitor) | Real-time Slack monitoring via Socket Mode |

## Installation

Install a plugin to your OpenClaw instance:

```bash
openclaw plugins install ./bambu-printer
openclaw plugins install ./slack-monitor
```

Then add the plugin config to your `openclaw.json` under `plugins.entries`.

## Development

```bash
# Install all plugin dependencies
npm install --workspaces

# Or install individually
cd bambu-printer && npm install
cd slack-monitor && npm install
```

## License

MIT
