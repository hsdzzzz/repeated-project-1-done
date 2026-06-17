import { spawn } from 'child_process';

const HERMES_TIMEOUT = 60000;

export function callHermesCli(message: string): Promise<string> {
  return new Promise((resolve, reject) => {
    console.log('[Hermes CLI] 开始调用, 消息:', message.substring(0, 50));

    const HERMES_CLI = 'C:/Users/User/AppData/Local/hermes/hermes-agent/venv/Scripts/hermes.exe';
    const cmd = `hermes -z "${message.replace(/"/g, '\\"')}"`;

    const proc = spawn('bash', ['-c', cmd], {
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
  cwd: 'C:/Users/User',
  env: { ...process.env, NO_COLOR: '1' }
});

    let output = '';
    let timeout: NodeJS.Timeout;
    let resolved = false;

    const cleanup = () => {
      proc.stdout?.removeAllListeners('data');
      proc.stderr?.removeAllListeners('data');
      clearTimeout(timeout);
    };

    proc.stdout?.on('data', (data: Buffer) => {
      const text = data.toString();
      output += text;
    });

    proc.stderr?.on('data', (data: Buffer) => {
      const text = data.toString();
      if (text.trim()) console.log('[Hermes CLI] stderr:', text.substring(0, 200));
    });

    proc.on('error', (err) => {
      console.error('[Hermes CLI] 进程错误:', err.message);
      if (!resolved) {
        resolved = true;
        cleanup();
        reject(err);
      }
    });

    proc.on('close', (code) => {
      console.log(`[Hermes CLI] close: code=${code}, outputLen=${output.length}`);
      if (!resolved) {
        cleanup();
        resolved = true;
        if (output.trim()) {
          resolve(output.trim());
        } else if (code === 0) {
          resolve('');
        } else {
          reject(new Error(`Hermes CLI 退出 code: ${code}`));
        }
      }
    });

    timeout = setTimeout(() => {
      console.log('[Hermes CLI] 超时!');
      if (!resolved) {
        cleanup();
        resolved = true;
        proc.kill('SIGTERM');
        if (output.trim()) {
          resolve(output.trim());
        } else {
          reject(new Error('Hermes CLI 超时'));
        }
      }
    }, HERMES_TIMEOUT);
  });
}

export function closeHermesProcess() {
  // no-op
}