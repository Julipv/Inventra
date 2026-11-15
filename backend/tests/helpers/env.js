const path = require('node:path');
const fs = require('node:fs');
const dotenv = require('dotenv');

const root = path.join(__dirname, '..', '..');
const testEnv = path.join(root, '.env.test');

dotenv.config({ path: fs.existsSync(testEnv) ? testEnv : path.join(root, '.env'), quiet: true });
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.JWT_SECRET ||= 'test-secret-'.padEnd(64, 'x');
