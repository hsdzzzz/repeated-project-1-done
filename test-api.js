const http = require('http');

const postData = JSON.stringify({
  message: '春晚音视频技术线路是什么样的',
  stream: false
});

const options = {
  hostname: 'localhost',
  port: 3002,
  path: '/agent/chat',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      const parsed = JSON.parse(data);
      console.log('answer length:', parsed.answer ? parsed.answer.length : 0);
      console.log('answer preview:', parsed.answer ? parsed.answer.substring(0, 800) : 'EMPTY');
      console.log('rounds:', parsed.rounds);
    } catch (e) {
      console.log('raw data:', data.substring(0, 500));
    }
  });
});

req.on('error', (e) => {
  console.error('请求错误:', e.message);
});

req.write(postData);
req.end();
