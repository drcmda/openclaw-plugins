import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

interface BambuConfig {
  ip: string;
  port?: number;
  username?: string;
  password: string;
  notifyChannel?: string;
  notifyTo?: string;
  progressMilestones?: number[];
}

interface PrinterState {
  lastGcodeState: string;
  lastPercent: number;
  lastError: string | number;
}

interface PluginApi {
  config: any;
  logger: {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string) => void;
  };
  registerService: (service: {
    id: string;
    start: () => void | Promise<void>;
    stop: () => void | Promise<void>;
  }) => void;
  runtime?: {
    messaging?: {
      send: (opts: { channel: string; to: string; text: string }) => Promise<any>;
    };
  };
}

export default function register(api: PluginApi) {
  const pluginConfig = api.config?.plugins?.entries?.['bambu-printer']?.config as BambuConfig | undefined;
  
  if (!pluginConfig?.ip || !pluginConfig?.password) {
    api.logger.warn('Bambu Printer: Missing ip or password in config, plugin disabled');
    return;
  }

  let mqttProcess: ChildProcess | null = null;
  let state: PrinterState = { lastGcodeState: '', lastPercent: 0, lastError: '' };
  let stopping = false;

  const config = {
    ip: pluginConfig.ip,
    port: pluginConfig.port || 8883,
    username: pluginConfig.username || 'bblp',
    password: pluginConfig.password,
    notifyChannel: pluginConfig.notifyChannel,
    notifyTo: pluginConfig.notifyTo,
    progressMilestones: pluginConfig.progressMilestones || [25, 50, 75, 100]
  };

  async function sendNotification(message: string) {
    api.logger.info(`Bambu: ${message}`);
    
    if (config.notifyChannel && config.notifyTo && api.runtime?.messaging) {
      try {
        await api.runtime.messaging.send({
          channel: config.notifyChannel,
          to: config.notifyTo,
          text: message
        });
      } catch (err: any) {
        api.logger.error(`Bambu: Failed to send notification: ${err.message}`);
      }
    }
  }

  function processMessage(data: string) {
    try {
      const msg = JSON.parse(data);
      if (!msg.print) return;

      const print = msg.print;
      const gcodeState = print.gcode_state;
      const mcPercent = print.mc_percent || 0;
      const gcodeFile = print.subtask_name || print.gcode_file || 'Unknown';
      const remainingTime = print.mc_remaining_time || 0;
      const printError = print.print_error || 0;

      if (!gcodeState) return;

      let shouldNotify = false;
      let message = '';

      // State transitions
      if (gcodeState !== state.lastGcodeState) {
        switch (gcodeState) {
          case 'RUNNING':
            if (state.lastGcodeState !== 'RUNNING') {
              message = `🖨️ Print started: ${gcodeFile}`;
              shouldNotify = true;
            }
            break;
          case 'FINISH':
            message = `✅ Print completed: ${gcodeFile}`;
            shouldNotify = true;
            break;
          case 'FAILED':
            message = `❌ Print failed: ${gcodeFile}`;
            shouldNotify = true;
            break;
          case 'PAUSE':
            message = `⏸️ Print paused: ${gcodeFile}`;
            shouldNotify = true;
            break;
          case 'IDLE':
            if (state.lastGcodeState === 'RUNNING' || state.lastGcodeState === 'PAUSE') {
              message = `🛑 Print stopped: ${gcodeFile}`;
              shouldNotify = true;
            }
            break;
        }
      }

      // Error detection
      if (printError && printError !== 0 && printError !== state.lastError) {
        message = `⚠️ Print error (${printError}): ${gcodeFile}`;
        shouldNotify = true;
      }

      // Progress milestones
      if (gcodeState === 'RUNNING' && mcPercent) {
        for (const milestone of config.progressMilestones) {
          if (mcPercent >= milestone && state.lastPercent < milestone) {
            const hours = Math.floor(remainingTime / 60);
            const mins = remainingTime % 60;
            const timeStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
            message = `📊 Print progress: ${mcPercent}% (${gcodeFile}) - ${timeStr} remaining`;
            shouldNotify = true;
            break;
          }
        }
      }

      // Update state
      state.lastGcodeState = gcodeState;
      state.lastPercent = mcPercent;
      state.lastError = printError;

      if (shouldNotify && message) {
        sendNotification(message);
      }
    } catch (err) {
      // Ignore JSON parse errors
    }
  }

  function startMqttSubscriber() {
    if (stopping) return;

    api.logger.info(`Bambu: Connecting to ${config.ip}:${config.port}...`);

    mqttProcess = spawn('mosquitto_sub', [
      '-h', config.ip,
      '-p', String(config.port),
      '-u', config.username,
      '-P', config.password,
      '-t', 'device/#',
      '--insecure',
      '--tls-version', 'tlsv1.2'
    ]);

    let buffer = '';
    let braceCount = 0;

    mqttProcess.stdout?.on('data', (data: Buffer) => {
      const text = data.toString();

      for (const char of text) {
        buffer += char;
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;

        if (braceCount === 0 && buffer.trim().length > 0) {
          processMessage(buffer.trim());
          buffer = '';
        }
      }
    });

    mqttProcess.stderr?.on('data', (data: Buffer) => {
      api.logger.warn(`Bambu MQTT: ${data.toString().trim()}`);
    });

    mqttProcess.on('close', (code) => {
      api.logger.info(`Bambu: MQTT subscriber exited (code ${code})`);
      mqttProcess = null;
      if (!stopping) {
        setTimeout(startMqttSubscriber, 5000);
      }
    });

    mqttProcess.on('error', (err: Error) => {
      api.logger.error(`Bambu: Failed to start MQTT subscriber: ${err.message}`);
      if (!stopping) {
        setTimeout(startMqttSubscriber, 5000);
      }
    });
  }

  api.registerService({
    id: 'bambu-printer-monitor',
    start: () => {
      api.logger.info('Bambu Printer Monitor starting...');
      stopping = false;
      startMqttSubscriber();
    },
    stop: () => {
      api.logger.info('Bambu Printer Monitor stopping...');
      stopping = true;
      if (mqttProcess) {
        mqttProcess.kill();
        mqttProcess = null;
      }
    }
  });
}
