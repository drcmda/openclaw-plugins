# Slack Monitor Plugin for OpenClaw

Real-time Slack monitoring via Socket Mode. Get instant notifications when you're mentioned or specific keywords appear.

## Features

- 💬 **Real-time alerts** - No polling, instant WebSocket-based notifications
- 📢 **Channel monitoring** - Watch specific channels for activity
- 👤 **Mention detection** - Alert when specific users are @mentioned
- 🔑 **Keyword matching** - Case-insensitive keyword detection
- 📩 **DM monitoring** - Optionally watch direct messages
- 🔔 **Flexible delivery** - Send alerts to Telegram, Discord, or any configured channel

## Requirements

- Slack App with Socket Mode enabled
- App-Level Token (`xapp-...`) with `connections:write` scope
- User Token (`xoxp-...`) for API calls
- Event subscriptions: `message.channels`, `message.groups`, `message.im`

## Installation

### From local directory:
```bash
openclaw plugins install /path/to/slack-monitor
```

### From GitHub (once published):
```bash
openclaw plugins install github:yourusername/openclaw-plugins/slack-monitor
```

## Configuration

Add to your `openclaw.json`:

```json5
{
  plugins: {
    entries: {
      "openclaw-slack-monitor": {
        enabled: true,
        config: {
          appToken: "xapp-...",           // App-Level Token (Socket Mode)
          userToken: "xoxp-...",          // User Token (API calls)
          watchChannels: ["C123ABC"],     // Channel IDs to monitor (empty = all)
          watchUserIds: ["U456DEF"],      // User IDs to watch for mentions
          watchKeywords: ["urgent"],      // Keywords to match (case-insensitive)
          watchDMs: true,                 // Monitor direct messages
          notifyChannel: "telegram",      // Where to send alerts
          notifyTo: "123456789"           // Recipient ID
        }
      }
    }
  }
}
```

## Slack App Setup

1. Go to **https://api.slack.com/apps** → Create New App (or use existing)
2. **Settings** → **Socket Mode** → Enable
3. **Basic Information** → **App-Level Tokens** → Generate with `connections:write`
4. **Event Subscriptions** → Enable Events → Subscribe to:
   - `message.channels` (public channels)
   - `message.groups` (private channels)
   - `message.im` (direct messages)
5. **OAuth & Permissions** → Install to workspace → Copy User Token

### Finding Channel IDs

Right-click a channel in Slack → "Copy link" → The ID is at the end of the URL.
Or use: `curl -H "Authorization: Bearer xoxp-..." https://slack.com/api/conversations.list`

## Configuration Options

| Option | Type | Required | Default | Description |
|--------|------|----------|---------|-------------|
| `appToken` | string | ✅ | - | App-Level Token for Socket Mode |
| `userToken` | string | ✅ | - | User Token for API calls |
| `watchChannels` | string[] | - | [] | Channel IDs to monitor (empty = all joined) |
| `watchUserIds` | string[] | - | [] | User IDs to detect mentions for |
| `watchKeywords` | string[] | - | [] | Keywords to match (case-insensitive) |
| `watchDMs` | boolean | - | true | Monitor direct messages |
| `notifyChannel` | string | - | - | Notification channel (telegram, discord, etc.) |
| `notifyTo` | string | - | - | Recipient ID for notifications |

## How it works

The plugin connects to Slack via Socket Mode (WebSocket) and receives message events in real-time. When a message matches your filters (channel + mention/keyword), it sends a notification through your configured channel.

This is **event-driven** (not polling), so:
- Notifications are instant
- No API rate limit concerns
- No cron jobs or token costs
- Minimal resource usage

## Troubleshooting

**"Missing appToken or userToken"**
- Ensure both tokens are set in the plugin config

**Not receiving events**
- Verify Socket Mode is enabled in Slack App settings
- Check Event Subscriptions are configured
- Reinstall the app to workspace if you added new scopes

**Connection drops**
- The plugin auto-reconnects on disconnect
- Check OpenClaw logs: `openclaw logs | grep -i slack`

## License

MIT
