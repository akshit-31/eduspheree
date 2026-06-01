const http = require('http');

const data = JSON.stringify({
  email: 'admin@edusphere.com',
  password: 'Admin@123',
});

function makeRequest(path, method, token, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: method,
      headers: {
        'Authorization': `Bearer ${token}`
      },
    };

    if (body) {
      options.headers['Content-Type'] = 'application/json';
      options.headers['Content-Length'] = Buffer.byteLength(body);
    }

    const req = http.request(options, (res) => {
      let resBody = '';
      res.on('data', (chunk) => resBody += chunk);
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, body: resBody });
      });
    });

    req.on('error', (e) => reject(e));

    if (body) {
      req.write(body);
    }
    req.end();
  });
}

const loginOptions = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/v1/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length,
  },
};

const req = http.request(loginOptions, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', async () => {
    const json = JSON.parse(body);
    console.log(`[LOGIN] Status: ${res.statusCode} | Token received: ${!!json.accessToken}`);
    
    if (!json.accessToken) return;
    const token = json.accessToken;

    const endpointsToTest = [
      '/api/v1/profile',
      '/api/v1/schools',
      '/api/v1/admin-users',
      '/api/v1/subscriptions',
      '/api/v1/subscriptions/plans',
      '/api/v1/invoices',
      '/api/v1/payments',
    ];

    let allPassed = true;

    for (const endpoint of endpointsToTest) {
      try {
        const { statusCode, body: resBody } = await makeRequest(endpoint, 'GET', token);
        const preview = resBody.length > 50 ? resBody.substring(0, 50) + '...' : resBody;
        if (statusCode === 200) {
          console.log(`[PASS] GET ${endpoint} -> 200 OK | ${preview}`);
        } else {
          console.error(`[FAIL] GET ${endpoint} -> ${statusCode} | ${resBody}`);
          allPassed = false;
        }
      } catch (err) {
        console.error(`[ERROR] GET ${endpoint} -> ${err.message}`);
        allPassed = false;
      }
    }

    console.log(`\n--- FINAL RESULT: ${allPassed ? 'ALL ENDPOINTS PASSED ✅' : 'SOME ENDPOINTS FAILED ❌'} ---`);
  });
});

req.on('error', (e) => console.error(e));
req.write(data);
req.end();
