const { SocketModeClient } = require('@slack/socket-mode');
const { WebClient } = require('@slack/web-api');

function register(api) {
  const pluginConfig = api.config?.plugins?.entries?.['openclaw-slack-monitor']?.config;
  
  if (!pluginConfig?.appToken || !pluginConfig?.userToken) {
    api.logger.warn('Slack Monitor: Missing appToken or userToken, plugin disabled');
    return;
  }

  const config = {
    appToken: pluginConfig.appToken,
    userToken: pluginConfig.userToken,
    watchChannels: pluginConfig.watchChannels || [],
    watchUserIds: pluginConfig.watchUserIds || [],
    watchKeywords: pluginConfig.watchKeywords || [],
    watchDMs: pluginConfig.watchDMs !== false,
    notifyChannel: pluginConfig.notifyChannel,
    notifyTo: pluginConfig.notifyTo
  };

  let socketClient = null;
  let webClient = null;
  let userCache = {};
  let channelCache = {};

  async function getUserName(userId) {
    if (userCache[userId]) return userCache[userId];
    try {
      const result = await webClient.users.info({ user: userId });
      const name = result.user?.real_name || result.user?.name || userId;
      userCache[userId] = name;
      return name;
    } catch (e) {
      return userId;
    }
  }

  async function getChannelName(channelId) {
    if (channelCache[channelId]) return channelCache[channelId];
    try {
      const result = await webClient.conversations.info({ channel: channelId });
      const name = result.channel?.name || channelId;
      channelCache[channelId] = name;
      return name;
    } catch (e) {
      return channelId;
    }
  }

  async function sendNotification(message) {
    api.logger.info(`Slack Monitor: ${message}`);
    
    if (config.notifyChannel && config.notifyTo && api.runtime?.messaging) {
      try {
        await api.runtime.messaging.send({
          channel: config.notifyChannel,
          to: config.notifyTo,
          text: message
        });
      } catch (err) {
        api.logger.error(`Slack Monitor: Failed to send notification: ${err.message}`);
      }
    }
  }

  function shouldNotify(event) {
    const text = event.text || '';
    const channel = event.channel || '';
    const channelType = event.channel_type || '';
    
    // Check if DM
    if (channelType === 'im') {
      return config.watchDMs;
    }
    
    // Check if in watched channels
    const inWatchedChannel = config.watchChannels.length === 0 || 
      config.watchChannels.includes(channel);
    
    if (!inWatchedChannel) return false;
    
    // Check for user mentions
    for (const userId of config.watchUserIds) {
      if (text.includes(`<@${userId}>`)) return true;
    }
    
    // Check for keywords (case-insensitive)
    const lowerText = text.toLowerCase();
    for (const keyword of config.watchKeywords) {
      if (lowerText.includes(keyword.toLowerCase())) return true;
    }
    
    // If no specific filters, notify on all messages in watched channels
    if (config.watchUserIds.length === 0 && config.watchKeywords.length === 0) {
      return true;
    }
    
    return false;
  }

  api.registerService({
    id: 'slack-monitor',
    start: async () => {
      api.logger.info('Slack Monitor starting...');
      
      webClient = new WebClient(config.userToken);
      socketClient = new SocketModeClient({ appToken: config.appToken });
      
      socketClient.on('message', async ({ event, ack }) => {
        await ack();
        
        // Skip bot messages and message_changed events
        if (event.bot_id || event.subtype === 'message_changed') return;
        
        if (shouldNotify(event)) {
          const userName = await getUserName(event.user);
          const channelName = event.channel_type === 'im' 
            ? 'DM' 
            : await getChannelName(event.channel);
          
          const preview = (event.text || '').substring(0, 200);
          const message = `💬 Slack: ${userName} in #${channelName}:\n${preview}`;
          
          await sendNotification(message);
        }
      });
      
      socketClient.on('connected', () => {
        api.logger.info('Slack Monitor: Connected to Slack via Socket Mode');
      });
      
      socketClient.on('disconnected', () => {
        api.logger.warn('Slack Monitor: Disconnected from Slack');
      });
      
      socketClient.on('error', (error) => {
        api.logger.error(`Slack Monitor: Socket error: ${error.message}`);
      });
      
      try {
        await socketClient.start();
      } catch (err) {
        api.logger.error(`Slack Monitor: Failed to connect: ${err.message}`);
      }
    },
    stop: async () => {
      api.logger.info('Slack Monitor stopping...');
      if (socketClient) {
        await socketClient.disconnect();
        socketClient = null;
      }
      webClient = null;
    }
  });
}

module.exports = register;
module.exports.default = register;
