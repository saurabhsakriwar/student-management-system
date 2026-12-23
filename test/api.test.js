// End-to-end API test using an in-memory MongoDB, so it runs anywhere
// without a local database. Run with: npm test
process.env.JWT_SECRET = 'test_secret';
process.env.JWT_EXPIRES_IN = '1d';

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const app = require('../src/app');

let passed = 0;
let failed = 0;

function check(name, condition) {
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}`);
  }
}

async function main() {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;

  const call = async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, json: await res.json() };
  };

  console.log('\n--- Auth ---');
  let r = await call('POST', '/api/auth/register', {
    name: 'Admin User', email: 'admin@test.com', password: 'admin123', role: 'admin',
  });
  check('register admin -> 201 + token', r.status === 201 && !!r.json.data.token);
  const adminToken = r.json.data.token;

  r = await call('POST', '/api/auth/register', {
    name: 'Student User', email: 'student@test.com', password: 'student123',
  });
  check('register student (default role) -> 201', r.status === 201 && r.json.data.role === 'student');
  const studentToken = r.json.data.token;

  r = await call('POST', '/api/auth/register', {
    name: 'Dup', email: 'admin@test.com', password: 'whatever1',
  });
  check('duplicate email -> 400', r.status === 400);

  r = await call('POST', '/api/auth/login', { email: 'admin@test.com', password: 'wrongpass' });
  check('login wrong password -> 401', r.status === 401);

  r = await call('POST', '/api/auth/login', { email: 'admin@test.com', password: 'admin123' });
  check('login correct -> 200 + token', r.status === 200 && !!r.json.data.token);

  r = await call('GET', '/api/auth/me', null, adminToken);
  check('GET /me with token -> 200', r.status === 200 && r.json.data.email === 'admin@test.com');

  r = await call('GET', '/api/students');
  check('no token -> 401', r.status === 401);

  console.log('\n--- Student CRUD + authorization ---');
  const seed = [
    { name: 'Aarav Sharma', email: 'aarav@test.com', age: 20, marks: 92, city: 'Delhi', department: 'Computer Science' },
    { name: 'Priya Singh', email: 'priya@test.com', age: 19, marks: 85, city: 'Mumbai', department: 'Computer Science' },
    { name: 'Rahul Verma', email: 'rahul@test.com', age: 22, marks: 67, city: 'Delhi', department: 'Mechanical' },
    { name: 'Sneha Patel', email: 'sneha@test.com', age: 21, marks: 78, city: 'Pune', department: 'Electronics' },
    { name: 'Karan Mehta', email: 'karan@test.com', age: 18, marks: 95, city: 'Delhi', department: 'Computer Science' },
  ];

  r = await call('POST', '/api/students', seed[0], studentToken);
  check('student role creating -> 403', r.status === 403);

  const ids = [];
  for (const s of seed) {
    r = await call('POST', '/api/students', s, adminToken);
    ids.push(r.json.data && r.json.data._id);
  }
  check('admin creates 5 students -> 201 each', ids.every(Boolean));

  r = await call('GET', '/api/students', null, studentToken);
  check('student role can view all -> 5', r.status === 200 && r.json.count === 5);

  r = await call('GET', `/api/students/${ids[0]}`, null, studentToken);
  check('get by id -> Aarav', r.status === 200 && r.json.data.name === 'Aarav Sharma');

  r = await call('GET', '/api/students/64b64c2f4f1a2b3c4d5e6f70', null, adminToken);
  check('get unknown id -> 404', r.status === 404);

  console.log('\n--- Search, filtering, sorting ---');
  r = await call('GET', '/api/students?city=Delhi', null, adminToken);
  check('filter city=Delhi -> 3', r.json.count === 3);

  r = await call('GET', '/api/students?department=Computer%20Science', null, adminToken);
  check('filter department=CS -> 3', r.json.count === 3);

  r = await call('GET', '/api/students?minMarks=80', null, adminToken);
  check('marks > 80 -> 3', r.json.count === 3);

  r = await call('GET', '/api/students?minAge=19&maxAge=21', null, adminToken);
  check('age 19-21 -> 3', r.json.count === 3);

  r = await call('GET', '/api/students?sort=marks:desc', null, adminToken);
  check('sort marks desc -> 95 first', r.json.data[0].marks === 95);

  r = await call('GET', '/api/students?sort=marks:asc', null, adminToken);
  check('sort marks asc -> 67 first', r.json.data[0].marks === 67);

  r = await call('GET', '/api/students?city=Delhi&minMarks=90&sort=marks:desc', null, adminToken);
  check('combined filter -> 2, top 95', r.json.count === 2 && r.json.data[0].marks === 95);

  console.log('\n--- Update + delete ---');
  r = await call('PUT', `/api/students/${ids[2]}`, { marks: 70 }, studentToken);
  check('student role updating -> 403', r.status === 403);

  r = await call('PUT', `/api/students/${ids[2]}`, { marks: 70, city: 'Jaipur' }, adminToken);
  check('admin updates -> marks 70, city Jaipur',
    r.status === 200 && r.json.data.marks === 70 && r.json.data.city === 'Jaipur');

  r = await call('DELETE', `/api/students/${ids[3]}`, null, studentToken);
  check('student role deleting -> 403', r.status === 403);

  r = await call('DELETE', `/api/students/${ids[3]}`, null, adminToken);
  check('admin deletes -> 200', r.status === 200);

  r = await call('GET', '/api/students', null, adminToken);
  check('count after delete -> 4', r.json.count === 4);

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);

  server.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
