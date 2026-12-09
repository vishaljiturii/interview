const http = require('http');

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/interviews/room/4yo9tp2x',
  method: 'PUT',
  headers: {
    'Content-Type': 'application/json',
    'Cookie': 'interview_admin_session=cmt1c0lbn000046ajt00mua88'
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Status:', res.statusCode, 'Data:', data));
});

req.on('error', e => console.error(e));
req.write(JSON.stringify({ violations: 5 }));
req.end();
