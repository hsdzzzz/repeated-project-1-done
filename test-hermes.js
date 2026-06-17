const { spawn } = require('child_process');

const hermesPath = 'C:\\Users\\User\\AppData\\Local\\hermes\\hermes-agent\\venv\\Scripts\\hermes.exe';

console.log('hermes chat -q...');
const p = spawn(hermesPath, ['chat', '-q', 'hi'], {
  stdio: ['pipe', 'pipe', 'pipe']
});

console.log('PID:', p.pid);

let out = '', err = '';
p.stdout.on('data', d => { console.log('stdout event'); out += d.toString(); });
p.stderr.on('data', d => { console.log('stderr event'); err += d.toString(); });
p.on('close', c => console.log('close:', c));
p.on('error', e => console.log('error:', e));

setTimeout(() => {
  console.log('=== 结果 ===');
  console.log('stdout:', JSON.stringify(out));
  console.log('stderr:', JSON.stringify(err));
  if (p.exitCode === null) {
    console.log('Killing...');
    p.kill();
  }
  process.exit(0);
}, 15000);
