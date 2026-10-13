import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), 'backend', '.env') });

const secret = process.env.JWT_SECRET;
if (!secret) {
  console.error('JWT_SECRET is not set. Refusing to generate a token with a default secret.');
  process.exit(1);
}
const token = jwt.sign({ id: 'dummy-id', role: 'ADMIN' }, secret);

console.log(token);
