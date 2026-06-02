async function main() {
  try {
    const res = await fetch('http://localhost:5003/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student1@demoschool.com',
        password: 'School123!'
      })
    });
    const data = await res.json();
    console.log('Status:', res.status);
    console.log('Login result:', data);
  } catch (err) {
    console.error('Login failed:', err);
  }
}

main();
